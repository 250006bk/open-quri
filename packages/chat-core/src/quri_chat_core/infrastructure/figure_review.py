"""回答の図を、出す前にモデルに見直させる。

形式が正しい図でも、内容に誤りがあることが多い（quri#1935 の実験では 41%）。
回答の quri-figure ブロックが閉じたら、直前のやりとり・質問・図の前の本文・図の JSON をモデルに渡し、
誤りを見つけて直させる。見直しが終わるまで、図とその後の本文は出さない。
方針は quri の docs/adr/20261112T0722_adr_chatbot-answer-figures.md と open-quri#252 にある。
"""

import asyncio
import json
import logging
import math
import re
import time
from collections.abc import AsyncIterator, Awaitable, Callable

from markdown_it import MarkdownIt
from pydantic import BaseModel, ConfigDict, Field
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.models import Model
from pydantic_ai.usage import RunUsage

from quri_chat_core.application.chat_engine_event import FigureDrawing, TextDelta
from quri_chat_core.domain.entities.message import Message
from quri_chat_core.domain.figure_validation import figure_problems
from quri_chat_core.domain.value_objects.message_role import MessageRole

logger = logging.getLogger(__name__)

# 回答 1 つで図の見直しに使える時間。長く止まるよりは、使い切った後の図を外して本文を続ける
_REVIEW_BUDGET_SECONDS = 20
# 直した図が描けないときに、問題を伝えて直させる回数
_OUTPUT_RETRIES = 2

_REVIEW_INSTRUCTIONS = """You check a figure before it is shown to a student. You get the previous exchange when there is one (the question may refer to it, such as "redraw the last figure"), the question, the answer text written before the figure, and the figure JSON (`quri-figure`). You do not see an image; the app draws the JSON as follows:
- `steps` numbers the items 1, 2, 3... by itself; `repeat` draws a loop over the items by index.
- `function_plot` evaluates each `expr` over x.min..x.max; `data` lines go through their points; `marks` are vertical lines at x.
- `vectors` and `scatter` with equal_axes draw both axes at the same scale; vectors start at `from` and end at `to`.
- `stack` draws the blocks in order, from the bottom up ("direction": "up", the default) or from the top down ("down"); `skips` are side paths between block indexes; `repeat` draws the stacked blocks once with the count.
- `tree` with "branches" draws `edge_label` on the line from the parent; "nested" does not draw `edge_label`; `neural_network` draws `neurons[i]` circles per layer and the lines given by `connect`.
- Labels are drawn as plain text; `emphasis` uses the accent color.
Work out what the drawn figure would show, computing values from the JSON when needed (lines, minima, lengths, angles, which side of a line points fall), and check that the figure is correct and teaches what the text says:
- the structure is right for the concept (e.g. which neurons connect, how many lines, local vs full connections, shared weights, which neurons are dropped, the order of blocks, where skip connections go, the shape of curves)
- every number, label, and count in the figure agrees with the answer text
- the figure draws the mechanism, labels what its arrows and lines mean, and makes one point
- the caption does not refer to what is drawn by its color (such as "the red line"), because the app chooses the colors; it refers to it by its label
- nothing is misleading or missing
Report only real errors, not matters of taste. If the figure is correct, return FigureCorrect.
If it has errors, write the problems in Japanese and return FigureFixed with the whole corrected figure JSON, keeping the same language for labels. Return FigureUnfixable only when no figure of the available kinds can show it correctly."""


# pydantic-ai は docstring を結果の説明としてモデルに渡すので、モデルへの説明は英語で別に書く
class FigureCorrect(BaseModel):
    """図に誤りがない。"""

    model_config = ConfigDict(
        extra="forbid", json_schema_extra={"description": "The figure is correct."}
    )


class FigureFixed(BaseModel):
    """図に誤りがあり、直した図を返す。"""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "description": "The figure has errors, and the corrected figure is returned."
        },
    )

    problems: list[str] = Field(description="The errors found, in Japanese.")
    fixed_figure: str = Field(description="The whole corrected quri-figure JSON.")


class FigureUnfixable(BaseModel):
    """図に誤りがあり、描ける種類のどの図でも直せない。"""

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={
            "description": "The figure has errors that no figure of the available kinds can fix."
        },
    )

    problems: list[str] = Field(description="The errors found, in Japanese.")


FigureReview = FigureCorrect | FigureFixed | FigureUnfixable


async def review_figure(
    model: Model,
    *,
    question: str,
    answer_before: str,
    figure_json: str,
    usage: RunUsage,
    previous_exchange: tuple[Message, ...] = (),
) -> str | None:
    """図を見直し、出す図の JSON を返す。図を出さないときは None を返す。

    誤りがなければ元の図、誤りがあれば直した図を返す。直した図が描けなければ、
    問題を伝えて直させる。それでも描けないときや、見直しに失敗したときは、
    誤りを含むかもしれない図を出すより、図を外して本文だけにする。
    使ったトークンは、直させた分も含めて usage に足す。
    previous_exchange は直前のやりとり。「さっきの図を描き直して」のような続きの質問で、何を指すかを分からせる。
    """
    started = time.monotonic()
    original_problems = _json_problems(figure_json, "The figure")
    # 一度誤りを報告したあとの「誤りなし」は、誤りのある元の図を出すことになるので受け付けない
    reported_errors = False

    agent: Agent[None, FigureReview] = Agent(
        model,
        output_type=[FigureCorrect, FigureFixed, FigureUnfixable],
        instructions=_REVIEW_INSTRUCTIONS,
        retries={"output": _OUTPUT_RETRIES},
    )

    @agent.output_validator
    def _check_drawable(review: FigureReview) -> FigureReview:
        nonlocal reported_errors
        if isinstance(review, FigureCorrect) and reported_errors:
            raise ModelRetry(
                "You already reported errors in the figure. "
                "Return FigureFixed with a corrected figure, or FigureUnfixable."
            )
        if isinstance(review, FigureCorrect) and original_problems:
            raise ModelRetry(
                f"The figure cannot be drawn: {'; '.join(original_problems)} "
                "Return FigureFixed with a figure without these problems."
            )
        if isinstance(review, FigureFixed):
            reported_errors = True
            if problems := _json_problems(review.fixed_figure, "fixed_figure"):
                raise ModelRetry(
                    f"fixed_figure cannot be drawn: {'; '.join(problems)} Return a corrected one."
                )
        return review

    prompt = (
        _previous_exchange_text(previous_exchange) + f"Question:\n{question}\n\n"
        f"Answer text before the figure:\n{answer_before}\n\n"
        f"Figure JSON:\n{figure_json}"
    )
    try:
        review = (await agent.run(prompt, usage=usage)).output
    except Exception as error:
        # 例外の文面と連鎖は図の値や違反の文面を含みうるので、型の名前だけを残す
        logger.warning("図の見直しに失敗したため、図を外す: %s", type(error).__name__)
        _log_outcome("failed", started)
        return None

    match review:
        case FigureCorrect():
            _log_outcome("correct", started)
            return figure_json
        case FigureFixed():
            _log_outcome("fixed", started, len(review.problems))
            return review.fixed_figure
        case FigureUnfixable():
            _log_outcome("unfixable", started, len(review.problems))
            return None


def _previous_exchange_text(messages: tuple[Message, ...]) -> str:
    speakers = {MessageRole.USER: "Student", MessageRole.ASSISTANT: "Assistant"}
    turns = [
        f"{speakers[message.role]}:\n{message.content}"
        for message in messages
        if message.role in speakers
    ]
    return f"Previous exchange:\n{'\n\n'.join(turns)}\n\n" if turns else ""


def _log_outcome(outcome: str, started: float, problem_count: int = 0) -> None:
    # 問題の文面と直した図は Logfire の pydantic-ai のスパンに残るので、ここでは件数と時間だけを書く
    logger.info(
        "図の見直し: outcome=%s, problem_count=%d, seconds=%.1f",
        outcome,
        problem_count,
        time.monotonic() - started,
    )


def _json_problems(figure_json: str, name: str) -> list[str]:
    """図の JSON を読み、形式の問題を返す。ブラウザの JSON.parse が拒む NaN と、ブラウザで無限大になる 1e400 や 400 桁の整数も問題にする。"""
    try:
        return figure_problems(
            json.loads(
                figure_json,
                parse_constant=_reject_constant,
                parse_float=_finite_float,
                parse_int=_finite_int,
            )
        )
    except (ValueError, RecursionError):
        return [f"{name} is not valid JSON."]


def _reject_constant(name: str) -> float:
    raise ValueError(f"{name} is not valid JSON.")


def _finite_float(text: str) -> float:
    value = float(text)
    if not math.isfinite(value):
        raise ValueError(f"{text} is not a finite number.")
    return value


def _finite_int(text: str) -> int:
    # Python の整数は桁に上限がないが、ブラウザは数を浮動小数点で読むので、同じ大きさで比べる
    _finite_float(text)
    return int(text)


# react-markdown（CommonMark）と同じく、0〜3 字下げの ``` か ~~~ に続く最初の語が quri-figure の行
_OPEN_FENCE = re.compile(
    r"^ {0,3}(`{3,}|~{3,})[ \t]*quri-figure(?=[ \t\r\n])[^\n]*\n", re.MULTILINE
)

# 引用やリストの中（4 字下げのコードも含む）の quri-figure の行。見直さず、learning-app も図にしない
_NESTED_FENCE = re.compile(
    r"^(?! {0,3}[`~])[ \t>*+\-.)\d]*(?:`{3,}|~{3,})[ \t]*quri-figure(?=[ \t\r\n]|$)", re.MULTILINE
)

# learning-app（react-markdown）と同じ CommonMark で、回答のどこがルート直下の図のブロックかを決める
_COMMONMARK = MarkdownIt("commonmark")
_LINE_BREAK = re.compile(r"\r\n?|\n")


def _opens_root_figure(text: str) -> bool:
    """text の最後の行が、ルート直下のコードブロックを開くか。

    コード例や HTML の中の行、引用やリストの中の行、字下げのコードの行は開かない。
    """
    line = len(_LINE_BREAK.findall(text)) - 1
    return any(
        token.type == "fence" and token.level == 0 and token.map and token.map[0] == line
        for token in _COMMONMARK.parse(text)
    )


ReviewFigure = Callable[[str, str], Awaitable[str | None]]
"""図の前の本文と図の JSON を受け取り、出す図の JSON か、図を出さないときは None を返す。"""


class FigureBlockReviewer:
    """回答のテキストストリームから quri-figure ブロックを取り出し、見直した図に差し替える。

    ブロックが閉じるまでと、見直しが終わるまでは、図とその後のテキストを出さない。
    回答はテキストを前から順に足して表示・保存されるため、図を後から差し込めない。
    見直しは前の図から順に行い、合わせて budget_seconds までにする。使い切った後の図は外す。
    """

    def __init__(
        self, review: ReviewFigure, *, budget_seconds: float = _REVIEW_BUDGET_SECONDS
    ) -> None:
        self._review = review
        self._budget_seconds = budget_seconds
        self._pending = ""
        self._emitted: list[str] = []
        self._drawing = False
        # 図のブロックが閉じるまで断片ごとに同じ行を確かめるので、本文全体を読み直さないよう覚えておく
        self._root_figure_checks: dict[str, bool] = {}

    async def feed(self, chunk: str) -> AsyncIterator[TextDelta | FigureDrawing]:
        """テキストの断片を受け取り、今出してよいテキストと、図を書き始めてから見直し終えるまでの間の合図を順に返す。"""
        self._pending += chunk
        async for event in self._release(at_end=False):
            yield event

    async def finish(self) -> AsyncIterator[TextDelta | FigureDrawing]:
        """ストリームの終わりに、残っているテキストを返す。

        閉じていない quri-figure ブロックは、見直していないので外す。
        learning-app は閉じていないブロックでも、JSON が読めれば図を描くため。
        図を出さなかった理由は、見直したときと同じくログに残す。
        """
        async for event in self._release(at_end=True):
            yield event
        opening = self._find_opening()
        if text := self._take(len(self._pending) if opening is None else opening.start()):
            yield TextDelta(content=text)
        self._pending = ""
        if opening is not None:
            _log_outcome("unclosed", time.monotonic())
        for _ in _NESTED_FENCE.finditer("".join(self._emitted)):
            _log_outcome("nested", time.monotonic())
        if self._drawing:
            yield self._drawing_changed(False)

    async def _release(self, *, at_end: bool) -> AsyncIterator[TextDelta | FigureDrawing]:
        while True:
            opening = self._find_opening()
            if text := self._take(self._text_length(opening, at_end=at_end)):
                yield TextDelta(content=text)
            if opening is None:
                return
            if opening.start() > 0:
                # 図より前の本文を出したので、残りの位置で探し直す
                continue
            if not self._drawing:
                # 図とその後の本文を止める間、クライアントが待ちを表示できるようにする
                yield self._drawing_changed(True)
            closing = self._find_closing(opening, at_end=at_end)
            if closing is None:
                return
            async for event in self._release_figure(opening, closing):
                yield event

    def _text_length(self, opening: re.Match[str] | None, *, at_end: bool) -> int:
        """今出してよい本文の長さ。図のブロックがあれば、その前まで。"""
        if opening is not None:
            return opening.start()
        # 行頭のフェンスになるかもしれない最後の行は、次の断片まで残す
        return len(self._pending) - (0 if at_end else self._undecided_line_length())

    def _find_closing(self, opening: re.Match[str], *, at_end: bool) -> re.Match[str] | None:
        """図のブロックの閉じのフェンス。まだ届いていないか、まだ長くなるかもしれないときは None。"""
        fence = opening.group(1)
        closing = re.compile(rf"\r?\n {{0,3}}{fence[0]}{{{len(fence)},}}[ \t]*(?=\r?\n|$)").search(
            self._pending, opening.end() - 1
        )
        if closing is None or (closing.end() == len(self._pending) and not at_end):
            return None
        return closing

    async def _release_figure(
        self, opening: re.Match[str], closing: re.Match[str]
    ) -> AsyncIterator[TextDelta | FigureDrawing]:
        """閉じた図のブロックを見直し、書いている合図を止めてから、出してよい図だけを返す。"""
        fence = opening.group(1)
        figure_json = self._pending[opening.end() : closing.start()]
        self._pending = self._pending[closing.end() :]
        reviewed = await self._review_within_budget(figure_json)
        yield self._drawing_changed(False)
        if reviewed is not None:
            self._emitted.append(block := f"{fence}quri-figure\n{reviewed}\n{fence}")
            yield TextDelta(content=block)

    async def _review_within_budget(self, figure_json: str) -> str | None:
        if self._budget_seconds <= 0:
            _log_outcome("out_of_time", time.monotonic())
            return None
        started = time.monotonic()
        try:
            async with asyncio.timeout(self._budget_seconds):
                return await self._review("".join(self._emitted), figure_json)
        except TimeoutError:
            _log_outcome("out_of_time", started)
            return None
        finally:
            self._budget_seconds -= time.monotonic() - started

    def _drawing_changed(self, drawing: bool) -> FigureDrawing:
        self._drawing = drawing
        return FigureDrawing(drawing=drawing)

    def _take(self, length: int) -> str:
        text, self._pending = self._pending[:length], self._pending[length:]
        self._emitted.append(text)
        return text

    def _at_line_start(self) -> bool:
        last = next((text for text in reversed(self._emitted) if text), "")
        return not last or last.endswith("\n")

    def _find_opening(self) -> re.Match[str] | None:
        emitted = "".join(self._emitted)
        return next(
            (
                m
                for m in _OPEN_FENCE.finditer(self._pending)
                if self._opens_root_figure(emitted + self._pending[: m.end()])
            ),
            None,
        )

    def _opens_root_figure(self, text: str) -> bool:
        if text not in self._root_figure_checks:
            self._root_figure_checks[text] = _opens_root_figure(text)
        return self._root_figure_checks[text]

    def _undecided_line_length(self) -> int:
        if "\n" not in self._pending and not self._at_line_start():
            return 0
        last_line = self._pending[self._pending.rfind("\n") + 1 :]
        indent = len(last_line) - len(last_line.lstrip(" "))
        undecided = indent <= 3 and last_line[indent : indent + 1] in ("", "`", "~")
        return len(last_line) if undecided else 0
