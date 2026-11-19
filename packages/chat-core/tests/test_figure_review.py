"""図の見直し（review_figure）と、回答の中の図のブロックの差し替え（FigureBlockReviewer）のテスト"""

import json
from collections.abc import Iterator

from pydantic_ai.messages import ModelMessage, ModelResponse, RetryPromptPart, ToolCallPart
from pydantic_ai.models.function import AgentInfo, FunctionModel

from quri_chat_core.infrastructure.figure_review import FigureBlockReviewer, review_figure

STEPS = {
    "kind": "steps",
    "title": "k-means の反復手順",
    "caption": "割り当てと中心の更新を、変わらなくなるまでくり返す。",
    "items": [{"label": "初期化"}, {"label": "割り当て"}, {"label": "中心の更新"}],
}
FIXED = {**STEPS, "repeat": {"from": 1, "to": 2, "label": "変わらなくなるまで"}}
UNDRAWABLE = {**STEPS, "repeat": {"from": 1, "to": 9}}


def _reviewer_model(*outputs: dict, seen: list[list[ModelMessage]] | None = None) -> FunctionModel:
    """見直しの結果を順に返すモデル。seen を渡すと、モデルが受け取ったメッセージを残す。"""
    replies: Iterator[dict] = iter(outputs)

    def respond(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
        if seen is not None:
            seen.append(list(messages))
        return ModelResponse(
            parts=[ToolCallPart(tool_name=info.output_tools[0].name, args=next(replies))]
        )

    return FunctionModel(function=respond)


def _no_errors() -> dict:
    return {"has_errors": False, "problems": [], "fixed_figure": None}


def _fixed(figure: dict) -> dict:
    return {
        "has_errors": True,
        "problems": ["くり返しが描かれていない"],
        "fixed_figure": json.dumps(figure, ensure_ascii=False),
    }


async def _review(model: FunctionModel, figure: dict) -> str | None:
    return await review_figure(
        model,
        question="k-means の手順を図で説明して",
        answer_before="k-means は、割り当てと中心の更新をくり返します。",
        figure_json=json.dumps(figure, ensure_ascii=False),
    )


class TestReviewFigure:
    async def test_誤りがなければ元の図をそのまま出す(self) -> None:
        figure_json = json.dumps(STEPS, ensure_ascii=False)
        result = await review_figure(
            _reviewer_model(_no_errors()),
            question="質問",
            answer_before="本文",
            figure_json=figure_json,
        )
        assert result == figure_json

    async def test_誤りがあれば直した図を出す(self) -> None:
        result = await _review(_reviewer_model(_fixed(FIXED)), STEPS)
        assert result is not None
        assert json.loads(result) == FIXED

    async def test_直した図が描けなければ問題を伝えて直させる(self) -> None:
        seen: list[list[ModelMessage]] = []
        result = await _review(_reviewer_model(_fixed(UNDRAWABLE), _fixed(FIXED), seen=seen), STEPS)
        assert result is not None
        assert json.loads(result) == FIXED
        retries = [
            part
            for part in seen[-1][-1].parts  # type: ignore[union-attr]
            if isinstance(part, RetryPromptPart)
        ]
        assert "repeat" in str(retries[0].content)

    async def test_直しても描けなければ図を外す(self) -> None:
        model = _reviewer_model(*[_fixed(UNDRAWABLE)] * 3)
        assert await _review(model, STEPS) is None

    async def test_この種類では直せないとされたら図を外す(self) -> None:
        model = _reviewer_model(
            {"has_errors": True, "problems": ["別の図が要る"], "fixed_figure": None}
        )
        assert await _review(model, STEPS) is None

    async def test_元の図が描けないのに誤りなしとされたら直させる(self) -> None:
        result = await _review(_reviewer_model(_no_errors(), _fixed(FIXED)), UNDRAWABLE)
        assert result is not None
        assert json.loads(result) == FIXED

    async def test_見直しに失敗したら図を外す(self) -> None:
        def fail(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
            raise RuntimeError("接続できない")

        assert await _review(FunctionModel(function=fail), STEPS) is None


def _block(figure: dict) -> str:
    return f"```quri-figure\n{json.dumps(figure, ensure_ascii=False)}\n```"


class _RecordingReview:
    """見直しを呼ばれた引数を残し、決めた結果を返す。"""

    def __init__(self, result: str | None) -> None:
        self.result = result
        self.calls: list[tuple[str, str]] = []

    async def __call__(self, answer_before: str, figure_json: str) -> str | None:
        self.calls.append((answer_before, figure_json))
        return self.result


async def _stream(reviewer: FigureBlockReviewer, chunks: list[str]) -> str:
    out = [await reviewer.feed(chunk) for chunk in chunks]
    return "".join(out) + reviewer.flush()


class TestFigureBlockReviewer:
    async def test_図のない回答はそのまま流す(self) -> None:
        review = _RecordingReview(None)
        reviewer = FigureBlockReviewer(review)
        assert await reviewer.feed("学習率が") == "学習率が"
        assert await _stream(reviewer, ["大きいと", "発散します。"]) == "大きいと発散します。"
        assert review.calls == []

    async def test_図のブロックは見直しの結果に差し替える(self) -> None:
        fixed_json = json.dumps(FIXED, ensure_ascii=False)
        review = _RecordingReview(fixed_json)
        text = f"手順は次のとおりです。\n\n{_block(STEPS)}\n\n以上です。"
        chunks = [text[i : i + 7] for i in range(0, len(text), 7)]
        result = await _stream(FigureBlockReviewer(review), chunks)
        assert (
            result == f"手順は次のとおりです。\n\n```quri-figure\n{fixed_json}\n```\n\n以上です。"
        )
        assert review.calls == [
            ("手順は次のとおりです。\n\n", json.dumps(STEPS, ensure_ascii=False))
        ]

    async def test_見直しで外した図は本文から除く(self) -> None:
        text = f"手順です。\n\n{_block(STEPS)}\n\n以上です。"
        result = await _stream(FigureBlockReviewer(_RecordingReview(None)), [text])
        assert result == "手順です。\n\n\n\n以上です。"

    async def test_見直しが終わるまで図の後の本文を出さない(self) -> None:
        reviewer = FigureBlockReviewer(_RecordingReview(None))
        assert await reviewer.feed("前です。\n```quri-figure\n{") == "前です。\n"
        assert await reviewer.feed('"kind": "steps"}') == ""
        assert await reviewer.feed("\n```\n後です。") == "\n後です。"

    async def test_閉じていない図のブロックは最後にそのまま出す(self) -> None:
        review = _RecordingReview(None)
        reviewer = FigureBlockReviewer(review)
        assert (
            await _stream(reviewer, ["前です。\n```quri-figure\n{"])
            == "前です。\n```quri-figure\n{"
        )
        assert review.calls == []

    async def test_ほかの言語のコードブロックは見直さない(self) -> None:
        review = _RecordingReview(None)
        text = "例です。\n```python\nprint(1)\n```\n"
        assert await _stream(FigureBlockReviewer(review), [text]) == text
        assert review.calls == []
