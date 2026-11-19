"""回答の図を、出す前にモデルに見直させる。

形式が正しい図でも、内容に誤りがあることが多い（quri#1935 の実験では 41%）。
回答の quri-figure ブロックが閉じたら、質問・図の前の本文・図の JSON をモデルに渡し、
誤りを見つけて直させる。見直しが終わるまで、図とその後の本文は出さない。
方針は quri の docs/adr/20261112T0722_adr_chatbot-answer-figures.md と open-quri#252 にある。
"""

import asyncio
import json
import logging
import re
import time
from collections.abc import AsyncIterator, Awaitable, Callable

from pydantic import BaseModel, Field
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.models import Model
from pydantic_ai.usage import RunUsage

from quri_chat_core.infrastructure.figure_validation import figure_problems

logger = logging.getLogger(__name__)

# 見直しは中央値で約 5 秒。長く止まるよりは、図を外して本文を続ける
_REVIEW_TIMEOUT_SECONDS = 20
# 直した図が描けないときに、問題を伝えて直させる回数
_OUTPUT_RETRIES = 2

_REVIEW_INSTRUCTIONS = """You check a figure before it is shown to a student. You get the question, the answer text written before the figure, and the figure JSON (`quri-figure`). You do not see an image; the app draws the JSON as follows:
- `steps` numbers the items 1, 2, 3... by itself; `repeat` draws a loop over the items by index.
- `function_plot` evaluates each `expr` over x.min..x.max; `data` lines go through their points; `marks` are vertical lines at x.
- `vectors` and `scatter` with equal_axes draw both axes at the same scale; vectors start at `from` and end at `to`.
- `layers` draws the blocks in order from input to output; `skips` are side paths between block indexes; `repeat` draws the stacked blocks once with the count.
- `tree` draws `edge_label` on the line from the parent; `network` draws `neurons[i]` circles per layer and the lines given by `connect`.
- Labels are drawn as plain text; `emphasis` uses the accent color.
Work out what the drawn figure would show, computing values from the JSON when needed (lines, minima, lengths, angles, which side of a line points fall), and check that the figure is correct and teaches what the text says:
- the structure is right for the concept (e.g. which neurons connect, how many lines, local vs full connections, shared weights, which neurons are dropped, the order of blocks, where skip connections go, the shape of curves)
- every number, label, and count in the figure agrees with the answer text
- the figure draws the mechanism, labels what its arrows and lines mean, and makes one point
- nothing is misleading or missing
Report only real errors, not matters of taste. If the figure is correct, return FigureCorrect.
If it has errors, write the problems in Japanese and return FigureFixed with the whole corrected figure JSON, keeping the same language for labels. Return FigureUnfixable only when no figure of the available kinds can show it correctly."""


class FigureCorrect(BaseModel):
    """The figure is correct."""


class FigureFixed(BaseModel):
    """The figure has errors, and the corrected figure is returned."""

    problems: list[str] = Field(description="The errors found, in Japanese.")
    fixed_figure: str = Field(description="The whole corrected quri-figure JSON.")


class FigureUnfixable(BaseModel):
    """The figure has errors that no figure of the available kinds can fix."""

    problems: list[str] = Field(description="The errors found, in Japanese.")


FigureReview = FigureCorrect | FigureFixed | FigureUnfixable


async def review_figure(
    model: Model, *, question: str, answer_before: str, figure_json: str, usage: RunUsage
) -> str | None:
    """図を見直し、出す図の JSON を返す。図を出さないときは None を返す。

    誤りがなければ元の図、誤りがあれば直した図を返す。直した図が描けなければ、
    問題を伝えて直させる。それでも描けないときや、見直しに失敗したときは、
    誤りを含むかもしれない図を出すより、図を外して本文だけにする。
    使ったトークンは、直させた分も含めて usage に足す。
    """
    started = time.monotonic()
    try:
        original_problems = figure_problems(json.loads(figure_json))
    except json.JSONDecodeError:
        original_problems = ["The figure is not valid JSON."]

    agent: Agent[None, FigureReview] = Agent(
        model,
        output_type=[FigureCorrect, FigureFixed, FigureUnfixable],
        instructions=_REVIEW_INSTRUCTIONS,
        retries={"output": _OUTPUT_RETRIES},
    )

    @agent.output_validator
    def _check_drawable(review: FigureReview) -> FigureReview:
        if isinstance(review, FigureCorrect) and original_problems:
            raise ModelRetry(
                f"The figure cannot be drawn: {'; '.join(original_problems)} "
                "Return FigureFixed with a figure without these problems."
            )
        if isinstance(review, FigureFixed):
            try:
                problems = figure_problems(json.loads(review.fixed_figure))
            except json.JSONDecodeError:
                problems = ["fixed_figure is not valid JSON."]
            if problems:
                raise ModelRetry(
                    f"fixed_figure cannot be drawn: {'; '.join(problems)} Return a corrected one."
                )
        return review

    prompt = (
        f"Question:\n{question}\n\n"
        f"Answer text before the figure:\n{answer_before}\n\n"
        f"Figure JSON:\n{figure_json}"
    )
    try:
        async with asyncio.timeout(_REVIEW_TIMEOUT_SECONDS):
            review = (await agent.run(prompt, usage=usage)).output
    except Exception:
        logger.exception("図の見直しに失敗したため、図を外す")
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


def _log_outcome(outcome: str, started: float, problem_count: int = 0) -> None:
    # 本番で、誤りなし・直した・外したの件数と時間を見るためのログ。
    # 問題の文面は質問や教材を引用することがあるので残さない
    logger.info(
        "図の見直し: outcome=%s, problem_count=%d, seconds=%.1f",
        outcome,
        problem_count,
        time.monotonic() - started,
    )


# learning-app（react-markdown）と同じく、行頭の ``` か ~~~ で始まり言語が quri-figure のブロック
_OPEN_FENCE = re.compile(r"^(`{3,}|~{3,})[ \t]*quri-figure\b[^\n]*\n", re.MULTILINE)

ReviewFigure = Callable[[str, str], Awaitable[str | None]]
"""図の前の本文と図の JSON を受け取り、出す図の JSON か、図を出さないときは None を返す。"""


class FigureBlockReviewer:
    """回答のテキストストリームから quri-figure ブロックを取り出し、見直した図に差し替える。

    ブロックが閉じるまでと、見直しが終わるまでは、図とその後のテキストを出さない。
    回答はテキストを前から順に足して表示・保存されるため、図を後から差し込めない。
    """

    def __init__(self, review: ReviewFigure) -> None:
        self._review = review
        self._pending = ""
        self._emitted: list[str] = []

    async def feed(self, chunk: str) -> AsyncIterator[str]:
        """テキストの断片を受け取り、今出してよいテキストを順に返す。"""
        self._pending += chunk
        async for text in self._release(at_end=False):
            yield text

    async def finish(self) -> AsyncIterator[str]:
        """ストリームの終わりに、残っているテキストを返す。

        閉じていない quri-figure ブロックは、見直していないので外す。
        learning-app は閉じていないブロックでも、JSON が読めれば図を描くため。
        """
        async for text in self._release(at_end=True):
            yield text
        opening = _OPEN_FENCE.search(self._pending)
        if text := self._take(len(self._pending) if opening is None else opening.start()):
            yield text
        self._pending = ""

    async def _release(self, *, at_end: bool) -> AsyncIterator[str]:
        while True:
            opening = _OPEN_FENCE.search(self._pending)
            if opening is None:
                # 行頭のフェンスになるかもしれない最後の行は、次の断片まで残す
                keep = 0 if at_end else _undecided_line_length(self._pending)
                if text := self._take(len(self._pending) - keep):
                    yield text
                return
            if text := self._take(opening.start()):
                yield text
            fence = opening.group(1)
            closing = re.compile(rf"\n{fence[0]}{{{len(fence)},}}[ \t]*(?=\n|$)").search(
                self._pending, opening.end() - 1
            )
            if closing is None or (closing.end() == len(self._pending) and not at_end):
                # 閉じのフェンスがまだ届いていないか、まだ長くなるかもしれない
                return
            figure_json = self._pending[opening.end() : closing.start()]
            self._pending = self._pending[closing.end() :]
            reviewed = await self._review("".join(self._emitted), figure_json)
            if reviewed is not None:
                self._emitted.append(block := f"{fence}quri-figure\n{reviewed}\n{fence}")
                yield block

    def _take(self, length: int) -> str:
        text, self._pending = self._pending[:length], self._pending[length:]
        self._emitted.append(text)
        return text


def _undecided_line_length(text: str) -> int:
    last_line = text[text.rfind("\n") + 1 :]
    return len(last_line) if last_line[:1] in ("`", "~") else 0
