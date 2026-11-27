"""図の形式の検証（figure_problems）のテスト"""

import json
from pathlib import Path

import pytest

from quri_chat_core.infrastructure.figure_validation import FIGURE_SCHEMA_PATH, figure_problems

# 図の形式の JSON Schema の正（learning-app が検証に使う契約）
_CONTRACTS_FIGURE_DIR = Path(__file__).resolve().parents[2] / "contracts" / "figure"
# 描けるかが分かれる図の例。learning-app の parse-quri-figure.test.ts も同じ例を読み、判定がそろうことを確かめる
_CASES = json.loads(
    (_CONTRACTS_FIGURE_DIR.parent / "figure-cases" / "figure-cases.json").read_text()
)


def _names(group: str) -> list[str]:
    return [case["name"] for case in _CASES[group]]


STEPS = {
    "kind": "steps",
    "title": "k-means の反復手順",
    "caption": "割り当てと中心の更新を、変わらなくなるまでくり返す。",
    "items": [{"label": "初期化"}, {"label": "割り当て"}, {"label": "中心の更新"}],
}


def _with(figure: dict, **changes: object) -> dict:
    return {**figure, **changes}


class TestBundledSchema:
    def test_同梱したスキーマはcontractsのスキーマと同じ(self) -> None:
        contracts = [
            json.loads(path.read_text()) for path in sorted(_CONTRACTS_FIGURE_DIR.rglob("*.json"))
        ]
        bundled = json.loads(FIGURE_SCHEMA_PATH.read_text())
        assert {schema["$id"]: schema for schema in bundled} == {
            schema["$id"]: schema for schema in contracts
        }, "packages/contracts/figure を変えたら、figure_validation.py の手順で同梱し直す"


class TestFigureProblems:
    @pytest.mark.parametrize(
        "figure", [case["figure"] for case in _CASES["drawable"]], ids=_names("drawable")
    )
    def test_描ける図には問題がない(self, figure: dict) -> None:
        assert figure_problems(figure) == []

    @pytest.mark.parametrize(
        "figure",
        [
            _with(STEPS, kind="pie"),
            _with(STEPS, colors=["red"]),
            {k: v for k, v in STEPS.items() if k != "caption"},
            "steps",
            {"kind": []},
        ],
        ids=[
            "知らない種類",
            "決めていない項目",
            "図の説明がない",
            "オブジェクトでない",
            "種類が文字列でない",
        ],
    )
    def test_スキーマに合わない図は問題を返す(self, figure: object) -> None:
        problems = figure_problems(figure)
        assert problems
        assert all(isinstance(problem, str) and problem for problem in problems)

    @pytest.mark.parametrize(
        "figure", [case["figure"] for case in _CASES["not_drawable"]], ids=_names("not_drawable")
    )
    def test_スキーマに合っても描けない図は問題を返す(self, figure: dict) -> None:
        assert figure_problems(figure)

    @pytest.mark.parametrize(
        "figure",
        [case["figure"] for case in _CASES["not_drawable_in_learning_app_only"]],
        ids=_names("not_drawable_in_learning_app_only"),
    )
    def test_式が描けるかはlearning_appだけが確かめる(self, figure: dict) -> None:
        # 式の読み取りを Python に写すと同じ規則を 2 か所で保守することになるので、ここでは通す
        assert figure_problems(figure) == []

    def test_番号が小数点付きで書かれていても確かめられる(self) -> None:
        # JSON Schema の integer は 1.0 も受け入れるので、番号として使う前に整数にする
        figure = {
            "kind": "grid",
            "caption": "右上のマスを強調する。",
            "panels": [{"cells": [["a", "b"], ["c", "d"]], "highlight": [[0.0, 1.0]]}],
        }
        assert figure_problems(figure) == []
        figure["panels"][0]["highlight"] = [[2.0, 0.0]]
        assert figure_problems(figure)
