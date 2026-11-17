"""図の書き方の指示（FIGURE_INSTRUCTIONS）のテスト"""

import pytest

from quri_chat_core.infrastructure.figure_instructions import FIGURE_INSTRUCTIONS
from quri_chat_core.infrastructure.pydantic_ai_engine import _BASE_SYSTEM_PROMPT

# learning-app が描ける図の種類。packages/contracts/figure/quri-figure.json と揃える
FIGURE_KINDS = [
    "steps",
    "function_plot",
    "vectors",
    "bars",
    "grid",
    "network",
    "layers",
    "tree",
    "scatter",
    "sequence",
]


class TestFigureInstructions:
    def test_図はquri_figureのコードブロックに書かせる(self) -> None:
        assert "```quri-figure" in FIGURE_INSTRUCTIONS or "`quri-figure`" in FIGURE_INSTRUCTIONS

    @pytest.mark.parametrize("kind", FIGURE_KINDS)
    def test_learning_appが描ける種類をすべて説明する(self, kind: str) -> None:
        assert f'"kind": "{kind}"' in FIGURE_INSTRUCTIONS

    def test_図が示すことを1文で書く項目を求める(self) -> None:
        assert '"caption"' in FIGURE_INSTRUCTIONS

    def test_HTMLやSVGを書かせない(self) -> None:
        assert "Do not write vega-lite, mermaid, svg, or html" in FIGURE_INSTRUCTIONS

    def test_システムプロンプトに含まれる(self) -> None:
        assert FIGURE_INSTRUCTIONS in _BASE_SYSTEM_PROMPT
