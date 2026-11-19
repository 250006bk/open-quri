"""図の見直し（review_figure）と、回答の中の図のブロックの差し替え（FigureBlockReviewer）のテスト"""

import json
from collections.abc import Iterator

from pydantic_ai.messages import ModelMessage, ModelResponse, RetryPromptPart, ToolCallPart
from pydantic_ai.models.function import AgentInfo, FunctionModel
from pydantic_ai.usage import RunUsage

from quri_chat_core.infrastructure.figure_review import FigureBlockReviewer, review_figure

STEPS = {
    "kind": "steps",
    "title": "k-means の反復手順",
    "caption": "割り当てと中心の更新を、変わらなくなるまでくり返す。",
    "items": [{"label": "初期化"}, {"label": "割り当て"}, {"label": "中心の更新"}],
}
FIXED = {**STEPS, "repeat": {"from": 1, "to": 2, "label": "変わらなくなるまで"}}
UNDRAWABLE = {**STEPS, "repeat": {"from": 1, "to": 9}}


def _reviewer_model(
    *outputs: tuple[str, dict], seen: list[list[ModelMessage]] | None = None
) -> FunctionModel:
    """見直しの結果を順に返すモデル。seen を渡すと、モデルが受け取ったメッセージを残す。"""
    replies: Iterator[tuple[str, dict]] = iter(outputs)

    def respond(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
        if seen is not None:
            seen.append(list(messages))
        kind, args = next(replies)
        tool = next(tool for tool in info.output_tools if tool.name.endswith(kind))
        return ModelResponse(parts=[ToolCallPart(tool_name=tool.name, args=args)])

    return FunctionModel(function=respond)


def _correct() -> tuple[str, dict]:
    return "FigureCorrect", {}


def _fixed(figure: dict) -> tuple[str, dict]:
    return "FigureFixed", {
        "problems": ["くり返しが描かれていない"],
        "fixed_figure": json.dumps(figure, ensure_ascii=False),
    }


def _unfixable() -> tuple[str, dict]:
    return "FigureUnfixable", {"problems": ["別の図が要る"]}


async def _review(model: FunctionModel, figure: dict, usage: RunUsage | None = None) -> str | None:
    return await review_figure(
        model,
        question="k-means の手順を図で説明して",
        answer_before="k-means は、割り当てと中心の更新をくり返します。",
        figure_json=json.dumps(figure, ensure_ascii=False),
        usage=usage or RunUsage(),
    )


class TestReviewFigure:
    async def test_誤りがなければ元の図をそのまま出す(self) -> None:
        figure_json = json.dumps(STEPS, ensure_ascii=False)
        result = await review_figure(
            _reviewer_model(_correct()),
            question="質問",
            answer_before="本文",
            figure_json=figure_json,
            usage=RunUsage(),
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
        assert await _review(_reviewer_model(_unfixable()), STEPS) is None

    async def test_元の図が描けないのに誤りなしとされたら直させる(self) -> None:
        result = await _review(_reviewer_model(_correct(), _fixed(FIXED)), UNDRAWABLE)
        assert result is not None
        assert json.loads(result) == FIXED

    async def test_見直しに失敗したら図を外す(self) -> None:
        def fail(messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
            raise RuntimeError("接続できない")

        assert await _review(FunctionModel(function=fail), STEPS) is None

    async def test_直させた回数も含めて使ったトークンを数える(self) -> None:
        usage = RunUsage()
        await _review(_reviewer_model(_fixed(UNDRAWABLE), _fixed(FIXED)), STEPS, usage)
        assert usage.requests == 2
        assert usage.input_tokens > 0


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
    out = [piece for chunk in chunks async for piece in reviewer.feed(chunk)]
    out += [piece async for piece in reviewer.finish()]
    return "".join(out)


class TestFigureBlockReviewer:
    async def test_図のない回答はそのまま流す(self) -> None:
        review = _RecordingReview(None)
        text = "学習率が大きいと発散します。"
        assert await _stream(FigureBlockReviewer(review), [text[:4], text[4:]]) == text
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

    async def test_見直しを待つ前に図より前の本文を出す(self) -> None:
        reviewer = FigureBlockReviewer(_RecordingReview(None))
        pieces = reviewer.feed(f"前です。\n{_block(STEPS)}\n後です。")
        assert await anext(pieces) == "前です。\n"
        assert [piece async for piece in pieces] == ["\n後です。"]

    async def test_見直しが終わるまで図の後の本文を出さない(self) -> None:
        reviewer = FigureBlockReviewer(_RecordingReview(None))
        assert await _stream_one(reviewer, "前です。\n```quri-figure\n{") == "前です。\n"
        assert await _stream_one(reviewer, '"kind": "steps"}') == ""
        assert await _stream_one(reviewer, "\n```\n後です。") == "\n後です。"

    async def test_チルダで囲んだ図のブロックも見直す(self) -> None:
        review = _RecordingReview(None)
        text = f"前です。\n~~~quri-figure\n{json.dumps(STEPS)}\n~~~\n後です。"
        assert await _stream(FigureBlockReviewer(review), [text]) == "前です。\n\n後です。"
        assert len(review.calls) == 1

    async def test_閉じていない図のブロックは見直さずに外す(self) -> None:
        # 閉じていなくても learning-app は描けるので、見直していない図を出さない
        review = _RecordingReview(None)
        text = f"前です。\n```quri-figure\n{json.dumps(STEPS)}"
        assert await _stream(FigureBlockReviewer(review), [text]) == "前です。\n"
        assert review.calls == []

    async def test_回答の最後で閉じた図のブロックも見直す(self) -> None:
        review = _RecordingReview(json.dumps(FIXED, ensure_ascii=False))
        result = await _stream(FigureBlockReviewer(review), [f"前です。\n{_block(STEPS)}"])
        assert result == f"前です。\n```quri-figure\n{json.dumps(FIXED, ensure_ascii=False)}\n```"

    async def test_行の途中やほかの言語のコードブロックは見直さない(self) -> None:
        review = _RecordingReview(None)
        text = "書き方は ```quri-figure です。\n```python\nprint(1)\n```\n"
        assert await _stream(FigureBlockReviewer(review), [text]) == text
        assert review.calls == []


async def _stream_one(reviewer: FigureBlockReviewer, chunk: str) -> str:
    return "".join([piece async for piece in reviewer.feed(chunk)])
