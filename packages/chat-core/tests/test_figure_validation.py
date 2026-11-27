"""図の形式の検証（figure_problems）のテスト"""

import json
from pathlib import Path

import pytest

from quri_chat_core.infrastructure.figure_validation import FIGURE_SCHEMA_PATH, figure_problems

# 図の形式の JSON Schema の正（learning-app が検証に使う契約）
_CONTRACTS_FIGURE_DIR = Path(__file__).resolve().parents[2] / "contracts" / "figure"

STACK = {
    "kind": "stack",
    "title": "Transformer のエンコーダ",
    "caption": "注意機構と全結合層を、残差接続をはさんで 6 回重ねる。",
    "blocks": [
        {"label": "入力の埋め込み"},
        {"label": "自己注意"},
        {"label": "足し算と正規化"},
        {"label": "全結合層"},
        {"label": "足し算と正規化"},
    ],
    "skips": [{"from": 0, "to": 2, "label": "残差"}],
    "repeat": {"from": 1, "to": 4, "label": "× 6"},
}

STEPS = {
    "kind": "steps",
    "title": "k-means の反復手順",
    "caption": "割り当てと中心の更新を、変わらなくなるまでくり返す。",
    "items": [{"label": "初期化"}, {"label": "割り当て"}, {"label": "中心の更新"}],
}

PLOT = {
    "kind": "function_plot",
    "caption": "値は少しずつ増える。",
    "x": {"min": 1, "max": 100},
    "data": [{"label": "値", "points": [[1, 1], [10, 2]]}],
}

GRID = {
    "kind": "grid",
    "caption": "対角のマスが大きい。",
    "panels": [
        {
            "row_labels": ["行1", "行2"],
            "col_labels": ["列1", "列2"],
            "cells": [["0.9", "0.1"], ["0.2", "0.8"]],
        }
    ],
}

NEURAL_NETWORK = {
    "kind": "neural_network",
    "caption": "全結合の 2 層。",
    "panels": [{"neurons": [3, 2], "connect": "full", "layer_labels": ["入力", "出力"]}],
}


def _with(figure: dict, **changes: object) -> dict:
    return {**figure, **changes}


def _with_panel(figure: dict, **changes: object) -> dict:
    return {**figure, "panels": [{**figure["panels"][0], **changes}]}


def _tree(depth: int) -> dict:
    node: dict = {"label": f"段{depth}"}
    for level in range(depth - 1, 0, -1):
        node = {"label": f"段{level}", "children": [node]}
    return {
        "kind": "tree",
        "title": "木",
        "caption": "木の深さ。",
        "style": "branches",
        "root": node,
    }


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
        "figure",
        [
            STACK,
            STEPS,
            _tree(4),
            PLOT,
            GRID,
            NEURAL_NETWORK,
            _with_panel(GRID, col_labels=["列1"]),
            _with_panel(NEURAL_NETWORK, layer_labels=["入力"]),
        ],
        ids=[
            "stack",
            "steps",
            "tree",
            "function_plot",
            "grid",
            "neural_network",
            "列の見出しが列より少ない",
            "層の名前が層より少ない",
        ],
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
        "figure",
        [
            _with(STACK, skips=[{"from": 0, "to": 5}]),
            _with(STACK, repeat={"from": 3, "to": 1, "label": "× 2"}),
            _with(STEPS, repeat={"from": 0, "to": 3}),
            _tree(5),
            _with(PLOT, y={"min": 10, "max": 0}),
            _with(PLOT, x={"min": 1, "max": 1}),
            _with(PLOT, x={"min": 1, "max": 100, "log": True}, marks=[{"x": -1, "label": "下限"}]),
            _with_panel(GRID, cells=[["0.9", "0.1"], ["0.2"]]),
            _with_panel(GRID, col_labels=["列1", "列2", "列3"]),
            _with_panel(GRID, row_labels=["行1", "行2", "行3"]),
            _with_panel(NEURAL_NETWORK, layer_labels=["入力", "中間", "出力"]),
            _with_panel(NEURAL_NETWORK, neurons=[5, 2], connect="local", kernel=3, shared=True),
        ],
        ids=[
            "残差の番号が範囲外",
            "くり返しが逆順",
            "くり返しが範囲外",
            "木が深すぎる",
            "縦軸の範囲が逆",
            "横軸の範囲がない",
            "対数の横軸に0以下の補助線",
            "行ごとにマスの数が違う",
            "列の見出しが列より多い",
            "行の見出しが行より多い",
            "層の名前が層より多い",
            "共有する重みの位置が決まらない",
        ],
    )
    def test_スキーマに合っても描けない図は問題を返す(self, figure: dict) -> None:
        assert figure_problems(figure)

    def test_対数の軸に0以下の点がある図は描けない(self) -> None:
        figure = {
            "kind": "function_plot",
            "title": "損失",
            "caption": "損失は学習とともに下がる。",
            "x": {"label": "エポック", "min": 0, "max": 3},
            "y": {"label": "損失", "log": True},
            "data": [{"label": "損失", "points": [[0, 1], [1, 0.1], [2, 0]]}],
        }
        assert figure_problems(figure)
        figure["data"][0]["points"][-1] = [2, 0.01]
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
