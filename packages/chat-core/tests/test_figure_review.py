"""図の見直し（review_figure）と、回答の中の図のブロックの差し替え（FigureBlockReviewer）のテスト"""

import asyncio
import json
import logging
import time
from collections.abc import Iterator

import pytest
from pydantic_ai.messages import ModelMessage, ModelResponse, ToolCallPart, ToolReturnPart
from pydantic_ai.models.function import AgentInfo, FunctionModel
from pydantic_ai.usage import RunUsage

from quri_chat_core.application.chat_engine_event import FigureDrawing, TextDelta
from quri_chat_core.infrastructure.figure_review import FigureBlockReviewer, review_figure

STEPS = {
    "kind": "steps",
    "title": "k-means の反復手順",
    "caption": "割り当てと中心の更新を、変わらなくなるまでくり返す。",
    "items": [{"label": "初期化"}, {"label": "割り当て"}, {"label": "中心の更新"}],
}
FIXED = {**STEPS, "repeat": {"from": 1, "to": 2, "label": "変わらなくなるまで"}}
UNDRAWABLE = {**STEPS, "repeat": {"from": 1, "to": 9}}
# ブラウザの JSON.parse が読めない NaN を含む図
BARS_WITH_NAN = '{"kind": "bars", "caption": "c", "items": [{"label": "A", "value": NaN}]}'
# JSON の文法には合うが、Python でもブラウザでも無限大になる数を含む図
BARS_WITH_HUGE_NUMBER = (
    '{"kind": "bars", "caption": "c", "items": [{"label": "A", "value": 1e400}]}'
)
# Python では整数のまま読めるが、ブラウザでは無限大になる 400 桁の整数を含む図
BARS_WITH_HUGE_INTEGER = (
    '{"kind": "bars", "caption": "c", "items": [{"label": "A", "value": 1' + "0" * 400 + "}]}"
)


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


def _fixed_json(figure_json: str) -> tuple[str, dict]:
    return "FigureFixed", {"problems": ["値が違う"], "fixed_figure": figure_json}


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
        # pydantic-ai 2.60 から、ModelRetry で直させた文は、出力のツールの結果（outcome="retried"）として渡る
        retries = [
            part
            for part in seen[-1][-1].parts  # type: ignore[union-attr]
            if isinstance(part, ToolReturnPart) and part.outcome == "retried"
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
        def fail(_messages: list[ModelMessage], _info: AgentInfo) -> ModelResponse:
            raise RuntimeError("接続できない")

        assert await _review(FunctionModel(function=fail), STEPS) is None

    async def test_見直しに失敗したときのログに図の中身を残さない(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        caplog.set_level(logging.INFO, logger="quri_chat_core.infrastructure.figure_review")
        model = _reviewer_model(*[_fixed({**STEPS, "secret_marker": 1})] * 3)
        assert await _review(model, STEPS) is None
        assert "secret_marker" not in caplog.text

    async def test_元の図が深すぎて読めなくても回答を止めずに直させる(self) -> None:
        result = await review_figure(
            _reviewer_model(_fixed(FIXED)),
            question="質問",
            answer_before="本文",
            figure_json="[" * 100_000 + "]" * 100_000,
            usage=RunUsage(),
        )
        assert result is not None
        assert json.loads(result) == FIXED

    @pytest.mark.parametrize(
        ("figure_json", "outputs"),
        [
            (BARS_WITH_NAN, [_correct(), _fixed(FIXED)]),
            (json.dumps(STEPS), [_fixed_json(BARS_WITH_NAN), _fixed(FIXED)]),
            (BARS_WITH_HUGE_NUMBER, [_correct(), _fixed(FIXED)]),
            (json.dumps(STEPS), [_fixed_json(BARS_WITH_HUGE_NUMBER), _fixed(FIXED)]),
            (BARS_WITH_HUGE_INTEGER, [_correct(), _fixed(FIXED)]),
        ],
        ids=[
            "NaNの元の図",
            "NaNの直した図",
            "1e400の元の図",
            "1e400の直した図",
            "400桁の整数の元の図",
        ],
    )
    async def test_ブラウザで読めない数を含む図は描けない図として直させる(
        self, figure_json: str, outputs: list[tuple[str, dict]]
    ) -> None:
        result = await review_figure(
            _reviewer_model(*outputs),
            question="質問",
            answer_before="本文",
            figure_json=figure_json,
            usage=RunUsage(),
        )
        assert result is not None
        assert json.loads(result) == FIXED

    async def test_誤りを報告したあとに誤りなしと答えても元の図は出さない(self) -> None:
        model = _reviewer_model(_fixed(UNDRAWABLE), _correct(), _fixed(FIXED))
        result = await _review(model, STEPS)
        assert result is not None
        assert json.loads(result) == FIXED

    async def test_結果の型にない項目を付けた答えは直させる(self) -> None:
        contradictory = ("FigureCorrect", {"problems": ["誤り"], "fixed_figure": json.dumps(FIXED)})
        result = await _review(_reviewer_model(contradictory, _fixed(FIXED)), STEPS)
        assert result is not None
        assert json.loads(result) == FIXED

    async def test_見直し結果の説明は英語のままモデルに渡す(self) -> None:
        # docstring は日本語で書くが、モデルへの指示は英語で書く
        descriptions: dict[str, str | None] = {}

        def respond(_messages: list[ModelMessage], info: AgentInfo) -> ModelResponse:
            descriptions.update({tool.name: tool.description for tool in info.output_tools})
            tool = next(tool for tool in info.output_tools if tool.name.endswith("FigureCorrect"))
            return ModelResponse(parts=[ToolCallPart(tool_name=tool.name, args={})])

        await _review(FunctionModel(function=respond), STEPS)
        assert sorted(descriptions.values()) == [
            "The figure has errors that no figure of the available kinds can fix.",
            "The figure has errors, and the corrected figure is returned.",
            "The figure is correct.",
        ]

    async def test_直させた回数も含めて使ったトークンを数える(self) -> None:
        usage = RunUsage()
        await _review(_reviewer_model(_fixed(UNDRAWABLE), _fixed(FIXED)), STEPS, usage)
        assert usage.requests == 2
        assert usage.input_tokens > 0


def _block(figure: dict) -> str:
    return f"```quri-figure\n{json.dumps(figure, ensure_ascii=False)}\n```"


class _RecordingReview:
    """見直しを呼ばれた引数を残し、seconds 秒かけて決めた結果を返す。"""

    def __init__(self, result: str | None, *, seconds: float = 0) -> None:
        self.result = result
        self.seconds = seconds
        self.calls: list[tuple[str, str]] = []

    async def __call__(self, answer_before: str, figure_json: str) -> str | None:
        self.calls.append((answer_before, figure_json))
        await asyncio.sleep(self.seconds)
        return self.result


async def _events(reviewer: FigureBlockReviewer, chunks: list[str]) -> list:
    out = [event for chunk in chunks async for event in reviewer.feed(chunk)]
    return out + [event async for event in reviewer.finish()]


def _text(events: list) -> str:
    return "".join(event.content for event in events if isinstance(event, TextDelta))


async def _stream(reviewer: FigureBlockReviewer, chunks: list[str]) -> str:
    return _text(await _events(reviewer, chunks))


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
        assert await anext(pieces) == TextDelta(content="前です。\n")
        assert [piece async for piece in pieces] == [
            FigureDrawing(drawing=True),
            FigureDrawing(drawing=False),
            TextDelta(content="\n後です。"),
        ]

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

    async def test_閉じていない図のブロックを外したことをログに残す(
        self, caplog: pytest.LogCaptureFixture
    ) -> None:
        caplog.set_level(logging.INFO, logger="quri_chat_core.infrastructure.figure_review")
        text = f"前です。\n```quri-figure\n{json.dumps(STEPS)}"
        await _stream(FigureBlockReviewer(_RecordingReview(None)), [text])
        assert "outcome=unclosed" in caplog.text

    async def test_回答の最後で閉じた図のブロックも見直す(self) -> None:
        review = _RecordingReview(json.dumps(FIXED, ensure_ascii=False))
        result = await _stream(FigureBlockReviewer(review), [f"前です。\n{_block(STEPS)}"])
        assert result == f"前です。\n```quri-figure\n{json.dumps(FIXED, ensure_ascii=False)}\n```"

    @pytest.mark.parametrize(
        "text",
        [
            "書き方は ```quri-figure です。\n",
            "```python\nprint(1)\n```\n",
            f"```quri-figure-example\n{json.dumps(STEPS)}\n```\n",
            f"    ```quri-figure\n{json.dumps(STEPS)}\n    ```\n",
        ],
        ids=["行の途中", "ほかの言語", "似た言語名", "4 字下げのコード"],
    )
    async def test_図のブロックでないコードは見直さない(self, text: str) -> None:
        review = _RecordingReview(None)
        assert await _stream(FigureBlockReviewer(review), [text]) == text
        assert review.calls == []

    @pytest.mark.parametrize(
        "text",
        [
            f"> ```quri-figure\n> {json.dumps(STEPS)}\n> ```\n",
            f"- 手順\n\n     ```quri-figure\n     {json.dumps(STEPS)}\n     ```\n",
        ],
        ids=["引用", "入れ子のリスト"],
    )
    async def test_引用やリストの中の図は見直さずに流す(self, text: str) -> None:
        # learning-app はルート直下の図だけを描き、ここで見直さない入れ子の図は描かない
        review = _RecordingReview(None)
        assert await _stream(FigureBlockReviewer(review), [text]) == text
        assert review.calls == []

    @pytest.mark.parametrize(
        "text",
        [
            f"> ```quri-figure\n> {json.dumps(STEPS)}\n> ```\n",
            f"- 手順\n\n     ```quri-figure\n     {json.dumps(STEPS)}\n     ```\n",
            f"1. ```quri-figure\n   {json.dumps(STEPS)}\n   ```\n",
        ],
        ids=["引用", "入れ子のリスト", "リストの項目"],
    )
    async def test_引用やリストの中の図を見直さなかったことをログに残す(
        self, text: str, caplog: pytest.LogCaptureFixture
    ) -> None:
        caplog.set_level(logging.INFO, logger="quri_chat_core.infrastructure.figure_review")
        await _stream(FigureBlockReviewer(_RecordingReview(None)), [text[:9], text[9:]])
        assert caplog.text.count("outcome=nested") == 1

    @pytest.mark.parametrize(
        "text",
        [f"前です。\n{_block(STEPS)}\n後です。", "書き方は ```quri-figure です。\n"],
        ids=["ルート直下の図", "行の途中"],
    )
    async def test_入れ子でない図は入れ子としてログに残さない(
        self, text: str, caplog: pytest.LogCaptureFixture
    ) -> None:
        caplog.set_level(logging.INFO, logger="quri_chat_core.infrastructure.figure_review")
        await _stream(FigureBlockReviewer(_RecordingReview(None)), [text])
        assert "outcome=nested" not in caplog.text

    @pytest.mark.parametrize("size", [1_000, 7, 1], ids=["一度に", "7 文字ずつ", "1 文字ずつ"])
    @pytest.mark.parametrize("fence", ["````", "~~~"], ids=["バッククォート", "チルダ"])
    async def test_コード例の中の図のブロックは見直さずに流す(self, fence: str, size: int) -> None:
        # learning-app はコード例の中身を図にしないので、見直して中身を消さない
        review = _RecordingReview(None)
        text = f"書き方の例です。\n\n{fence}text\n{_block(STEPS)}\n{fence}\n\n以上です。"
        chunks = [text[i : i + size] for i in range(0, len(text), size)]
        assert await _stream(FigureBlockReviewer(review), chunks) == text
        assert review.calls == []

    async def test_コード例の中の引用の印の後のフェンスではコード例を閉じない(self) -> None:
        # ルート直下のコードブロックの中では、引用の印の後のフェンスもコードの中身
        review = _RecordingReview(None)
        text = f"````text\n> ````\n{_block(STEPS)}\n````\n"
        assert await _stream(FigureBlockReviewer(review), [text]) == text
        assert review.calls == []

    async def test_閉じていないコード例の中の図のブロックは見直さずに流す(self) -> None:
        # 閉じていないコードブロックは回答の終わりまで続き、learning-app は中身を図にしない
        review = _RecordingReview(None)
        text = f"例です。\n````text\n{_block(STEPS)}\n"
        assert await _stream(FigureBlockReviewer(review), [text]) == text
        assert review.calls == []

    @pytest.mark.parametrize(
        "code",
        [
            "```python\nprint(1)\n```\n",
            "````text\n```\nprint(1)\n````\n",
            "- ```python\n  print(1)\n  ```\n",
            "> ```python\n> print(1)\n> ```\n",
        ],
        ids=["コード", "中にフェンスのあるコード", "リストの項目のコード", "引用のコード"],
    )
    async def test_閉じたコード例の後の図のブロックは見直す(self, code: str) -> None:
        review = _RecordingReview(None)
        text = f"{code}\n{_block(STEPS)}\n後です。"
        assert await _stream(FigureBlockReviewer(review), [text]) == f"{code}\n\n後です。"
        assert len(review.calls) == 1

    @pytest.mark.parametrize("size", [1_000, 7, 1], ids=["一度に", "7 文字ずつ", "1 文字ずつ"])
    @pytest.mark.parametrize(
        "before",
        ["> ```python\n> print(0)\n\n", "    ```\n\n"],
        ids=["引用の中で閉じていないコード", "4 字下げのコード"],
    )
    async def test_引用や字下げのコードの後のコード例の中の図は見直さない(
        self, before: str, size: int
    ) -> None:
        review = _RecordingReview(None)
        text = f"{before}````text\n{_block(STEPS)}\n````\n\n以上です。"
        chunks = [text[i : i + size] for i in range(0, len(text), size)]
        assert await _stream(FigureBlockReviewer(review), chunks) == text
        assert review.calls == []

    @pytest.mark.parametrize("size", [1_000, 7, 1], ids=["一度に", "7 文字ずつ", "1 文字ずつ"])
    @pytest.mark.parametrize(
        "before",
        ["> ```python\n> print(0)\n\n```\nprint(1)\n```\n\n", "<!--\n```python\n-->\n\n"],
        ids=["引用の中で閉じていないコードの後のコード", "HTML のコメントの中のフェンス"],
    )
    async def test_コードでない行の後のルート直下の図は見直す(self, before: str, size: int) -> None:
        # learning-app はこれらの後の図を描くので、見直さずに出さない
        review = _RecordingReview(None)
        text = f"{before}{_block(STEPS)}\n後です。"
        chunks = [text[i : i + size] for i in range(0, len(text), size)]
        assert await _stream(FigureBlockReviewer(review), chunks) == f"{before}\n後です。"
        assert len(review.calls) == 1

    async def test_引用の中で閉じていないコードの後のルート直下の図は見直す(self) -> None:
        # 引用が終わるとコードも閉じ、learning-app は後の図を描くので、見直さずに出さない
        review = _RecordingReview(None)
        text = f"> ```python\n> print(1)\n\n{_block(STEPS)}\n後です。"
        expected = "> ```python\n> print(1)\n\n\n後です。"
        assert await _stream(FigureBlockReviewer(review), [text]) == expected
        assert len(review.calls) == 1

    async def test_行の途中で区切られた断片の先頭のフェンスは図として見ない(self) -> None:
        review = _RecordingReview(None)
        chunks = ["書き方は ", f"```quri-figure\n{json.dumps(STEPS)}\n```\nです。"]
        assert await _stream(FigureBlockReviewer(review), chunks) == "".join(chunks)
        assert review.calls == []

    async def test_3字下げまでの図のブロックも見直す(self) -> None:
        review = _RecordingReview(None)
        text = f"前です。\n   ```quri-figure\n{json.dumps(STEPS)}\n   ```\n後です。"
        chunks = [text[i : i + 3] for i in range(0, len(text), 3)]
        assert await _stream(FigureBlockReviewer(review), chunks) == "前です。\n\n後です。"
        assert len(review.calls) == 1

    @pytest.mark.parametrize("size", [1_000, 7, 1], ids=["一度に", "7 文字ずつ", "1 文字ずつ"])
    async def test_受け取り方によらず見直しに渡す図は同じ(self, size: int) -> None:
        review = _RecordingReview(None)
        text = f"手順です。\n{_block(STEPS)}\n以上です。"
        chunks = [text[i : i + size] for i in range(0, len(text), size)]
        await _stream(FigureBlockReviewer(review), chunks)
        assert review.calls == [("手順です。\n", json.dumps(STEPS, ensure_ascii=False))]

    @pytest.mark.parametrize("split", [False, True], ids=["一度に", "CR と LF が別の断片"])
    async def test_改行がCRLFでも図の後の本文を残す(self, split: bool) -> None:
        review = _RecordingReview(None)
        figure_json = json.dumps(STEPS)
        text = f"説明。\r\n```quri-figure\r\n{figure_json}\r\n```\r\n後の本文。"
        cut = text.index("```\r\n後") + 4
        chunks = [text[:cut], text[cut:]] if split else [text]
        assert await _stream(FigureBlockReviewer(review), chunks) == "説明。\r\n\r\n後の本文。"
        assert review.calls == [("説明。\r\n", figure_json)]

    async def test_使える時間を過ぎた見直しは打ち切って図を外す(self) -> None:
        review = _RecordingReview("{}", seconds=10)
        text = f"前です。\n{_block(STEPS)}\n後です。"
        started = time.monotonic()
        events = await _events(FigureBlockReviewer(review, budget_seconds=0.05), [text])
        assert time.monotonic() - started < 1
        assert _text(events) == "前です。\n\n後です。"


class TestSeveralFigures:
    """1 つの回答に図が 2 つ以上あるとき"""

    async def test_図を前から順に見直して差し替える(self) -> None:
        fixed_json = json.dumps(FIXED, ensure_ascii=False)
        review = _RecordingReview(fixed_json)
        text = f"前です。\n{_block(STEPS)}\n間です。\n{_block(STEPS)}\n後です。"
        result = await _stream(FigureBlockReviewer(review), [text])
        figure = f"```quri-figure\n{fixed_json}\n```"
        assert result == f"前です。\n{figure}\n間です。\n{figure}\n後です。"
        # 後の図は、見直した前の図を含む本文と合わせて見直す
        assert review.calls[1][0] == f"前です。\n{figure}\n間です。\n"

    async def test_後の図の見直しは前の見直しで残った時間で打ち切る(self) -> None:
        review = _RecordingReview("{}", seconds=0.3)
        text = f"前です。\n{_block(STEPS)}\n間です。\n{_block(STEPS)}\n後です。"
        events = await _events(FigureBlockReviewer(review, budget_seconds=0.5), [text])
        assert len(review.calls) == 2
        assert _text(events) == "前です。\n```quri-figure\n{}\n```\n間です。\n\n後です。"

    async def test_見直しの時間を使い切った後の図は見直さずに外す(self) -> None:
        review = _RecordingReview("{}", seconds=0.1)
        text = f"前です。\n{_block(STEPS)}\n間です。\n{_block(STEPS)}\n後です。"
        events = await _events(FigureBlockReviewer(review, budget_seconds=0.05), [text])
        assert len(review.calls) == 1
        assert _text(events) == "前です。\n\n間です。\n\n後です。"
        assert [event for event in events if isinstance(event, FigureDrawing)] == [
            FigureDrawing(drawing=True),
            FigureDrawing(drawing=False),
        ] * 2


class TestFigureDrawing:
    """図を書いている間（書き始めから、出すか外すと決めるまで）を合図で知らせる"""

    async def test_図を出すときは書き始めに合図し図の直前に終わりを合図する(self) -> None:
        text = f"前です。\n{_block(STEPS)}\n後です。"
        chunks = [text[i : i + 7] for i in range(0, len(text), 7)]
        events = await _events(FigureBlockReviewer(_RecordingReview("{}")), chunks)
        drawings = [event for event in events if isinstance(event, FigureDrawing)]
        assert drawings == [FigureDrawing(drawing=True), FigureDrawing(drawing=False)]
        figure_at = next(
            i
            for i, e in enumerate(events)
            if isinstance(e, TextDelta) and "quri-figure" in e.content
        )
        assert events[figure_at - 1] == FigureDrawing(drawing=False)

    async def test_ブロックが閉じる前から書いている合図を出す(self) -> None:
        reviewer = FigureBlockReviewer(_RecordingReview(None))
        events = [event async for event in reviewer.feed("前です。\n```quri-figure\n{")]
        assert events == [TextDelta(content="前です。\n"), FigureDrawing(drawing=True)]

    @pytest.mark.parametrize(
        "text",
        [f"前です。\n{_block(STEPS)}\n後です。", "前です。\n```quri-figure\n{"],
        ids=["見直しで外す", "閉じないまま終わる"],
    )
    async def test_図を出さないときも終わりを合図する(self, text: str) -> None:
        events = await _events(FigureBlockReviewer(_RecordingReview(None)), [text])
        assert [event for event in events if isinstance(event, FigureDrawing)] == [
            FigureDrawing(drawing=True),
            FigureDrawing(drawing=False),
        ]

    async def test_図のない回答では合図しない(self) -> None:
        events = await _events(FigureBlockReviewer(_RecordingReview(None)), ["図のない回答です。"])
        assert not any(isinstance(event, FigureDrawing) for event in events)


async def _stream_one(reviewer: FigureBlockReviewer, chunk: str) -> str:
    return _text([event async for event in reviewer.feed(chunk)])
