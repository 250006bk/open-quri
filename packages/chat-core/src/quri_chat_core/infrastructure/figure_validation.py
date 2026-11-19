"""図の形式（quri-figure）を、learning-app が描く前と同じ条件で確かめる。

図の見直しでモデルが直した図を、回答に出す前に確かめるために使う。
スキーマの正は packages/contracts/figure にある。quri の API のイメージには chat-core だけが入るので、
同じスキーマを figure_schema.json に同梱し、テストで contracts と同じであることを守る。
同梱し直すときは、chat-core のディレクトリで次を実行する。

    uv run python -m quri_chat_core.infrastructure.figure_validation
"""

import json
import sys
from functools import cache
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator
from referencing import Registry, Resource

FIGURE_SCHEMA_PATH = Path(__file__).with_name("figure_schema.json")

_ROOT_SCHEMA = "quri-figure.json"

# learning-app の parse-quri-figure.ts と同じ上限。超えるとスマホの幅で描けない
_MAX_LINES = 4
_MAX_TREE_DEPTH = 4
_MAX_TREE_LEAVES = 8


def bundle_figure_schemas(figure_dir: Path) -> list[dict[str, Any]]:
    """contracts の図の形式のスキーマを、1 つのリストにまとめる。"""
    paths = [figure_dir / _ROOT_SCHEMA, *sorted((figure_dir / "schemas").glob("*.json"))]
    return [json.loads(path.read_text()) for path in paths]


@cache
def _validators() -> dict[str, Draft202012Validator]:
    """図の種類（kind）ごとの検証器。種類ごとに検証すると、違反の場所を具体的に返せる。"""
    schemas = json.loads(FIGURE_SCHEMA_PATH.read_text())
    registry: Registry = Registry().with_resources(
        (schema["$id"], Resource.from_contents(schema)) for schema in schemas
    )
    root = schemas[0]
    validators = {}
    for ref in root["oneOf"]:
        schema = registry.contents(ref["$ref"])
        validators[schema["properties"]["kind"]["const"]] = Draft202012Validator(
            schema, registry=registry
        )
    return validators


def figure_problems(figure: Any) -> list[str]:
    """図の形式の問題を返す。空なら、learning-app が描ける。

    式が描けるか（関数の式を読めるか、範囲に点があるか）は learning-app だけが確かめる。
    式の読み取りを Python に写すと、同じ規則を 2 か所で保守することになるため。
    """
    if not isinstance(figure, dict):
        return ["The figure must be a JSON object."]
    validators = _validators()
    kind = figure.get("kind")
    if kind not in validators:
        return [f"`kind` must be one of: {', '.join(sorted(validators))}."]
    errors = sorted(validators[kind].iter_errors(figure), key=lambda error: list(error.path))
    if errors:
        return [f"{_location(error.absolute_path)}: {error.message}" for error in errors]
    return _drawing_problems(figure)


def _location(path: Any) -> str:
    return "/".join(str(part) for part in path) or "(root)"


def _drawing_problems(figure: dict[str, Any]) -> list[str]:
    """JSON Schema では書けない条件。同じ図の中の番号の参照、点の数、木の大きさ。"""
    match figure["kind"]:
        case "function_plot":
            return _function_plot_problems(figure)
        case "steps":
            return _repeat_problems(figure.get("repeat"), len(figure["items"]), "items")
        case "layers":
            count = len(figure["blocks"])
            problems = _repeat_problems(figure.get("repeat"), count, "blocks")
            problems += [
                f"skips/{i}: `from` and `to` must be block indexes below {count}."
                for i, skip in enumerate(figure.get("skips", []))
                if skip["from"] >= count or skip["to"] >= count
            ]
            return problems
        case "sequence":
            count = len(figure["actors"])
            return [
                f"messages/{i}: `from` and `to` must be actor indexes below {count}."
                for i, message in enumerate(figure["messages"])
                if message["from"] >= count or message["to"] >= count
            ]
        case "grid":
            return [
                f"panels/{p}/highlight: [{row}, {col}] is outside the cells."
                for p, panel in enumerate(figure["panels"])
                for row, col in panel.get("highlight", [])
                if row >= len(panel["cells"]) or col >= len(panel["cells"][row])
            ]
        case "network":
            return [
                f"panels/{p}/dropped: [{layer}, {neuron}] is not a neuron of the panel."
                for p, panel in enumerate(figure["panels"])
                for layer, neuron in panel.get("dropped", [])
                if layer >= len(panel["neurons"]) or neuron >= panel["neurons"][layer]
            ]
        case "tree":
            depth, leaves = _tree_shape(figure["root"])
            if depth > _MAX_TREE_DEPTH or leaves > _MAX_TREE_LEAVES:
                return [
                    f"root: the tree has {depth} levels and {leaves} leaves; "
                    f"use at most {_MAX_TREE_DEPTH} levels and {_MAX_TREE_LEAVES} leaves."
                ]
            return []
        case _:
            return []


def _repeat_problems(repeat: dict[str, Any] | None, count: int, items: str) -> list[str]:
    if repeat is None or repeat["from"] <= repeat["to"] < count:
        return []
    return [f"repeat: `from` <= `to` must be {items} indexes below {count}."]


def _function_plot_problems(figure: dict[str, Any]) -> list[str]:
    series = figure.get("series", [])
    data = figure.get("data", [])
    if not 0 < len(series) + len(data) <= _MAX_LINES:
        return [f"Draw 1 to {_MAX_LINES} lines in total with `series` and `data`."]
    # 対数の軸では 0 以下の点を描けない。learning-app は点を落とさず、図ごと出さない
    log_x = figure.get("x", {}).get("log", False)
    log_y = figure.get("y", {}).get("log", False)
    return [
        f"data/{i}: a log axis cannot show points at 0 or below."
        for i, line in enumerate(data)
        if any((log_x and x <= 0) or (log_y and y <= 0) for x, y in line["points"])
    ]


def _tree_shape(node: dict[str, Any]) -> tuple[int, int]:
    children = node.get("children", [])
    if not children:
        return 1, 1
    shapes = [_tree_shape(child) for child in children]
    return 1 + max(depth for depth, _ in shapes), sum(leaves for _, leaves in shapes)


if __name__ == "__main__":
    contracts_dir = Path(__file__).resolve().parents[4] / "contracts" / "figure"
    FIGURE_SCHEMA_PATH.write_text(
        json.dumps(bundle_figure_schemas(contracts_dir), ensure_ascii=False, indent=2) + "\n"
    )
    sys.stdout.write(f"{FIGURE_SCHEMA_PATH} を書き直しました\n")
