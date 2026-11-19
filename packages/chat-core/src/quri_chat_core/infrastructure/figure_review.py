"""回答の図を、出す前にモデルに見直させる。

形式が正しい図でも、内容に誤りがあることが多い（quri#1935 の実験では 41%）。
回答の quri-figure ブロックが閉じたら、質問・図の前の本文・図の JSON をモデルに渡し、
誤りを見つけて直させる。見直しが終わるまで、図とその後の本文は出さない。
方針は quri の docs/adr/20261112T0722_adr_chatbot-answer-figures.md と open-quri#252 にある。
"""

import asyncio
import json
import logging
import time
from collections.abc import Awaitable, Callable

from pydantic import BaseModel, Field
from pydantic_ai import Agent, ModelRetry
from pydantic_ai.models import Model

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
Report only real errors, not matters of taste. If the figure is correct, set `has_errors` to false.
If it has errors, write the problems in Japanese and return the whole corrected figure JSON in `fixed_figure`, keeping the same language for labels. Set `fixed_figure` to null only when no figure of the available kinds can show it correctly."""


class FigureReview(BaseModel):
    """見直しの結果。"""

    has_errors: bool = Field(description="True if the figure has errors.")
    problems: list[str] = Field(default_factory=list, description="The errors found, in Japanese.")
    fixed_figure: str | None = Field(
        default=None,
        description="The whole corrected quri-figure JSON when has_errors is true.",
    )


async def review_figure(
    model: Model, *, question: str, answer_before: str, figure_json: str
) -> str | None:
    """図を見直し、出す図の JSON を返す。図を出さないときは None を返す。

    誤りがなければ元の図、誤りがあれば直した図を返す。直した図が描けなければ、
    問題を伝えて直させる。それでも描けないときや、見直しに失敗したときは、
    誤りを含むかもしれない図を出すより、図を外して本文だけにする。
    """
    started = time.monotonic()
    try:
        original_problems = figure_problems(json.loads(figure_json))
    except json.JSONDecodeError:
        original_problems = ["The figure is not valid JSON."]

    agent = Agent(
        model,
        output_type=FigureReview,
        instructions=_REVIEW_INSTRUCTIONS,
        retries={"output": _OUTPUT_RETRIES},
    )

    @agent.output_validator
    def _check_drawable(review: FigureReview) -> FigureReview:
        if not review.has_errors:
            if original_problems:
                raise ModelRetry(
                    "The figure cannot be drawn: "
                    f"{'; '.join(original_problems)} "
                    "Set has_errors to true and return a fixed_figure without these problems."
                )
            return review
        if review.fixed_figure is None:
            return review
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
            review = (await agent.run(prompt)).output
    except Exception:
        logger.exception("図の見直しに失敗したため、図を外す")
        _log_outcome("failed", started)
        return None

    if not review.has_errors:
        _log_outcome("no_errors", started)
        return figure_json
    if review.fixed_figure is None:
        _log_outcome("unfixable", started, review.problems)
        return None
    _log_outcome("fixed", started, review.problems)
    return review.fixed_figure


def _log_outcome(outcome: str, started: float, problems: list[str] | None = None) -> None:
    # 本番で、誤りなし・直した・外したの件数と時間を見るためのログ
    logger.info(
        "図の見直し: outcome=%s, problems=%s, seconds=%.1f",
        outcome,
        problems or [],
        time.monotonic() - started,
    )


_OPEN_FENCE = "```quri-figure"
_CLOSE_FENCE = "\n```"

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
        self._in_block = False
        self._emitted: list[str] = []

    async def feed(self, chunk: str) -> str:
        """テキストの断片を受け取り、今出してよいテキストを返す。"""
        self._pending += chunk
        output: list[str] = []
        while True:
            if not self._in_block:
                start = self._pending.find(_OPEN_FENCE)
                if start == -1:
                    # 開きのフェンスの途中で切れているかもしれない分は、次の断片まで残す
                    keep = _partial_fence_length(self._pending)
                    output.append(self._pending[: len(self._pending) - keep])
                    self._pending = self._pending[len(self._pending) - keep :]
                    break
                output.append(self._pending[:start])
                self._pending = self._pending[start:]
                self._in_block = True
            body_start = self._pending.find("\n") + 1
            close = self._pending.find(_CLOSE_FENCE, body_start) if body_start else -1
            if close == -1:
                break
            figure_json = self._pending[body_start:close]
            self._pending = self._pending[close + len(_CLOSE_FENCE) :]
            self._in_block = False
            answer_before = "".join(self._emitted) + "".join(output)
            reviewed = await self._review(answer_before, figure_json)
            if reviewed is not None:
                output.append(f"{_OPEN_FENCE}\n{reviewed}{_CLOSE_FENCE}")
        text = "".join(output)
        self._emitted.append(text)
        return text

    def flush(self) -> str:
        """ストリームの終わりに、残っているテキストを返す。閉じていないブロックもそのまま出す。"""
        text, self._pending = self._pending, ""
        return text


def _partial_fence_length(text: str) -> int:
    for length in range(min(len(_OPEN_FENCE) - 1, len(text)), 0, -1):
        if text.endswith(_OPEN_FENCE[:length]):
            return length
    return 0
