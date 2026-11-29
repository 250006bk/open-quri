"""図の書き方の指示（FIGURE_INSTRUCTIONS）のテスト"""

import json
import re
from pathlib import Path

import pytest

from quri_chat_core.infrastructure.figure_instructions import FIGURE_INSTRUCTIONS
from quri_chat_core.infrastructure.figure_validation import figure_problems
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

# プロンプトの中の、1 行で書いた図の形式の例
EXAMPLES = [
    json.loads(match)
    for match in re.findall(r'(\{"kind": "\w+".*\})\s*$', FIGURE_INSTRUCTIONS, re.MULTILINE)
]


class TestFigureInstructions:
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

    def test_learning_appが描ける種類をすべて例で説明する(self) -> None:
        assert sorted(example["kind"] for example in EXAMPLES) == sorted(KIND_SCHEMAS)

    @pytest.mark.parametrize("example", EXAMPLES, ids=lambda example: example["kind"])
    def test_例はそのまま描ける図になっている(self, example: dict) -> None:
        # モデルは例を写して書くので、例が描けないと回答の図も描けなくなる
        assert figure_problems(example) == []

    def test_既定ではシステムプロンプトに含めない(self) -> None:
        assert FIGURE_INSTRUCTIONS not in _BASE_SYSTEM_PROMPT
        assert FIGURE_INSTRUCTIONS not in PydanticAIChatEngine._build_system_prompt(None)

    def test_図を有効にすると言語の決まりの前に含める(self) -> None:
        prompt = PydanticAIChatEngine._build_system_prompt(None, figures_enabled=True)
        assert FIGURE_INSTRUCTIONS in prompt
        assert prompt.index(FIGURE_INSTRUCTIONS) < prompt.index("Language rule:")
