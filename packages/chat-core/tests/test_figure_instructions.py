"""図の書き方の指示（常に渡す FIGURE_INSTRUCTIONS と、種類ごとに後から読み込む capability）のテスト"""

import json
import re
from pathlib import Path

import pytest

from quri_chat_core.domain.figure_validation import figure_problems
from quri_chat_core.infrastructure.figure_instructions import (
    FIGURE_INSTRUCTIONS,
    figure_capabilities,
    figure_capability_id,
)
from quri_chat_core.infrastructure.pydantic_ai_engine import (
    _BASE_SYSTEM_PROMPT,
    PydanticAIChatEngine,
)

# 図の形式の JSON Schema（learning-app が検証に使う契約）。プロンプトの例と食い違わないように照らし合わせる
_FIGURE_SCHEMA_DIR = Path(__file__).resolve().parents[2] / "contracts" / "figure"


def _kind_schemas() -> dict[str, dict]:
    root = json.loads((_FIGURE_SCHEMA_DIR / "quri-figure.json").read_text())
    schemas = [json.loads((_FIGURE_SCHEMA_DIR / ref["$ref"]).read_text()) for ref in root["oneOf"]]
    return {schema["properties"]["kind"]["const"]: schema for schema in schemas}


KIND_SCHEMAS = _kind_schemas()
CAPABILITIES = {capability.id: capability for capability in figure_capabilities()}


def _instructions(kind: str) -> str:
    instructions = CAPABILITIES[figure_capability_id(kind)].get_instructions()
    assert isinstance(instructions, list)
    return "\n".join(str(part) for part in instructions)


def _rules(kind: str) -> str:
    """種類の書き方のうち、例の前に置く決まり（例と上限の一覧は含めない）"""
    return _instructions(kind).split('\n{"kind"', 1)[0]


def _examples(text: str) -> list[dict]:
    """指示の中の、1 行で書いた図の形式の例"""
    return [json.loads(match) for match in re.findall(r'(\{"kind": "\w+".*\})\s*$', text, re.M)]


class TestFigureInstructions:
    """図を描くかの判断と、どの図にも共通する決まり（常にシステムプロンプトに入れる）"""

    def test_図はquri_figureのコードブロックに書かせる(self) -> None:
        assert "fenced code block with the language `quri-figure`" in FIGURE_INSTRUCTIONS

    def test_図は回答の末尾ではなく支える段落の直後に置かせる(self) -> None:
        # 「説明の後」だと、Azure で 6 回とも回答の末尾に置いた。段落の直後なら 7 回中 4 回は途中に置いた
        assert "Put each figure right after the paragraph it supports" in FIGURE_INSTRUCTIONS
        assert "Put the figure after the explanation" not in FIGURE_INSTRUCTIONS

    def test_図はリストや引用の中に置かせない(self) -> None:
        # 入れ子の図は見直さないので、learning-app は図にせずコードのまま出す
        assert "Never put a figure inside a list or a quote" in FIGURE_INSTRUCTIONS

    def test_図がなくても読める本文を書かせる(self) -> None:
        assert "The text must read well without the figure" in FIGURE_INSTRUCTIONS

    def test_図を外しても本文が食い違わないよう図を予告させない(self) -> None:
        # staging で、見直しが図を外したあとに「以下は…図です」が残った
        assert "Never announce the figure in the text" in FIGURE_INSTRUCTIONS

    def test_どの種類でも描けない図は書かせず本文でそう伝えさせる(self) -> None:
        # 書いても見直しで外れ、回答が 4〜6 秒止まるだけになる
        assert "If none of the kinds can draw it correctly, do not write a figure" in (
            FIGURE_INSTRUCTIONS
        )
        assert "say in one sentence that this kind of figure cannot be drawn here" in (
            FIGURE_INSTRUCTIONS
        )

    def test_色はアプリが決めるので描いたものを色で呼ばせない(self) -> None:
        # 色そのものを教える回答（RGB など）は妨げないよう、描いたものの呼び方に絞る
        assert "Never refer to what is drawn by its color" in FIGURE_INSTRUCTIONS
        assert "Never mention colors" not in FIGURE_INSTRUCTIONS

    def test_図の種類の書き方は含めず_描く前に読み込ませる(self) -> None:
        # 図を描かない回答にまで、すべての種類の書き方を送らないため（#322）
        assert _examples(FIGURE_INSTRUCTIONS) == []
        assert "load_capability" in FIGURE_INSTRUCTIONS
        assert "figure-<kind>" in FIGURE_INSTRUCTIONS

    def test_読み込めるのは一覧にあるcapabilityだけと伝える(self) -> None:
        # 検索のツールがないと、モデルが keyword_search を読み込もうとして回答ごと失敗した（#334）
        assert "Pass `load_capability` only an id from the list of capabilities" in (
            FIGURE_INSTRUCTIONS
        )
        assert "Tools such as search are not capabilities" in FIGURE_INSTRUCTIONS

    def test_既定ではシステムプロンプトに含めない(self) -> None:
        assert FIGURE_INSTRUCTIONS not in _BASE_SYSTEM_PROMPT
        assert FIGURE_INSTRUCTIONS not in PydanticAIChatEngine._build_system_prompt(None)

    def test_図を有効にすると言語の決まりの前に含める(self) -> None:
        prompt = PydanticAIChatEngine._build_system_prompt(None, figures_enabled=True)
        assert FIGURE_INSTRUCTIONS in prompt
        assert prompt.index(FIGURE_INSTRUCTIONS) < prompt.index("Language rule:")


class TestFigureCapabilities:
    """図の種類ごとの書き方（使うときだけ load_capability で読み込む）"""

    def test_learning_appが描ける種類ごとにcapabilityがある(self) -> None:
        assert sorted(CAPABILITIES) == sorted(figure_capability_id(kind) for kind in KIND_SCHEMAS)

    def test_capabilityのidは図の種類の前にfigureを付けたもの(self) -> None:
        assert figure_capability_id("bars") == "figure-bars"
        assert figure_capability_id("function_plot") == "figure-function_plot"

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_書き方は読み込むまで隠し_一覧には1行の説明だけを出す(self, kind: str) -> None:
        capability = CAPABILITIES[figure_capability_id(kind)]
        assert capability.defer_loading is True
        assert capability.description
        assert "\n" not in capability.description

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_書き方にはその種類の例だけがある(self, kind: str) -> None:
        assert [example["kind"] for example in _examples(_instructions(kind))] == [kind]

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_例はそのまま描ける図になっている(self, kind: str) -> None:
        # モデルは例を写して書くので、例が描けないと回答の図も描けなくなる
        for example in _examples(_instructions(kind)):
            assert figure_problems(example) == []

    @pytest.mark.parametrize(
        ("kind", "limits"),
        [
            ("vectors", ["`vectors`: at most 8 items", "`points`: at most 8 items"]),
            ("steps", ["`items`: 2 to 7 items", "`items[].detail`: at most 160 characters"]),
            ("neural_network", ["`panels[].neurons[]`: 1 to 8", "`panels[].kernel`: 1 to 4"]),
            ("tree", ["`root.children`: at most 8 items", "`root.edge_label`: at most 40"]),
            ("sequence", ["`actors[]`: at most 30 characters", "`messages`: at most 10 items"]),
        ],
    )
    def test_書き方には公開の契約の数と文字数の上限がある(
        self, kind: str, limits: list[str]
    ) -> None:
        # 上限を超えた図は描かれずに消えるので、契約（JSON Schema）の上限をそのまま伝える
        for limit in limits:
            assert limit in _instructions(kind)

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_どの種類の書き方もquri_figureのブロックに書かせる(self, kind: str) -> None:
        # デスクトップ版のスライドは Web 版の常に渡す指示を持たないので、種類の書き方だけで書けるようにする
        assert "`quri-figure`" in _instructions(kind)

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_emphasisの決まりはemphasisを書ける種類にだけある(self, kind: str) -> None:
        # steps の書き方の「emphasis は 2 つまで」で、モデルが items に emphasis を書いた（#334）
        can_emphasize = "$defs/emphasis" in json.dumps(KIND_SCHEMAS[kind])
        assert ('"emphasis"' in _rules(kind)) == can_emphasize

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_番号の決まりはその種類が番号で指す項目だけを挙げる(self, kind: str) -> None:
        schema = json.dumps(KIND_SCHEMAS[kind])
        for name in ("repeat", "skips", "dropped", "highlight"):
            mentioned = re.search(rf"\b{name}\b", _rules(kind)) is not None
            assert mentioned == (f'"{name}":' in schema), name

    @pytest.mark.parametrize(
        ("kind", "indexes"),
        [
            ("sequence", "`messages[].from`, `messages[].to`"),
            ("steps", "`repeat.from`, `repeat.to`"),
            ("neural_network", "`panels[].dropped`"),
            ("grid", "`panels[].highlight`"),
        ],
    )
    def test_番号で指す項目は0始まりと伝える(self, kind: str, indexes: str) -> None:
        assert f"- Indexes count from 0: {indexes}." in _rules(kind)

    @pytest.mark.parametrize("kind", ["vectors", "bars", "function_plot", "tree"])
    def test_番号で指す項目がない種類には番号の決まりを書かない(self, kind: str) -> None:
        # vectors や scatter の from と to は座標で、番号ではない
        assert "Indexes count from 0" not in _rules(kind)

    @pytest.mark.parametrize("kind", sorted(KIND_SCHEMAS))
    def test_kindは必ず書かせ_示していない項目は書かせない(self, kind: str) -> None:
        # 書き方を読み込んだあと、kind のない図を書いて描けなくなった（#334 の前後比較で 73 個中 2 個）
        assert f'Always write "kind": "{kind}"' in _rules(kind)
        assert "Write only the properties shown here" in _rules(kind)

    def test_強調を書けない表では_highlightを2つまでにさせる(self) -> None:
        assert "- Mark at most two cells in `highlight`." in _rules("grid")

    def test_局所接続はlearning_appの描画と同じ向きで説明する(self) -> None:
        # learning-app は次の層の各ニューロンへ、前の層の近傍 kernel 個から線を引く
        instructions = _instructions("neural_network")
        assert (
            '"local" (each neuron of the next layer receives from `kernel` neighboring neurons '
            "of the layer before it" in instructions
        )
        assert "one top neuron receives from 7 inputs" in instructions
        assert "each neuron to `kernel` neighbors in the next layer" not in instructions
