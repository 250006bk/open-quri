"""回答やスライドの中に図を出すための、モデルへの指示。

モデルは図の種類（kind）と値だけの JSON（図の形式）を quri-figure コードブロックに書き、
見た目は learning-app が決める。項目は packages/contracts/figure/ の JSON Schema と揃える。

図を描くかの判断（FIGURE_INSTRUCTIONS）は短いので Web 版のシステムプロンプトに常に入れ、
種類ごとの書き方は capability にして、描くと決めた種類だけを load_capability で読み込ませる。
種類ごとの書き方は Web 版とデスクトップ版のスライドで同じものを使う。
"""

from dataclasses import dataclass
from typing import Any

from pydantic_ai.capabilities import Capability

from quri_chat_core.infrastructure.figure_limits import figure_limits, figure_paths

FIGURE_INSTRUCTIONS = """Figures:
- First decide whether a figure would teach more than a well-written paragraph. If text or a table says it equally well, do not draw. Never draw for lists, factual lookups, schedules, locations, procedures of the course, error messages, or yes/no questions.
- When the explanation is about a shape, a direction, a change, a comparison of quantities, or a structure, draw a figure even if the student did not ask for one.
- If the question is a quiz, exam, or homework item, do not draw a figure that reveals the answer.
- Never invent measurements. If the values are only illustrative (not data from the course materials), generate them from a simple formula and say in the text that the figure is a schematic.
- Draw the mechanism, not its name: show the parts the explanation hinges on (which neurons connect, the path data takes, what changes between two options). Label every arrow and line with what it means. One figure makes one point.
- Write all text in the figure in the student's language, in plain text. Do not use LaTeX or Markdown inside a figure; use Unicode such as ‖v‖₂, γ, √d, x².
- Explain in the text what the figure shows, and make every number, symbol, and label in the figure match the text exactly. Do not draw diagrams with plain-text characters in ```text blocks.
- Put each figure right after the paragraph it supports, as a supplement. Never put a figure inside a list or a quote; start its fence at the beginning of a line. The text must read well without the figure, because the figure may be left out after it is checked. Never announce the figure in the text: do not write sentences such as "see the figure below" or 「以下は〜の図です」.
- The kinds of figures the app can draw are the `figure-<kind>` capabilities listed below. If none of the kinds can draw it correctly, do not write a figure (for example a Sankey diagram, a mosaic plot, a heatmap, or a contour map): say in one sentence that this kind of figure cannot be drawn here, and explain with text or a table instead.
- Once you decide to draw, call `load_capability` with the `figure-<kind>` of the kind you chose, and write a figure only after you have loaded how to write its kind. Pass `load_capability` only an id from the list of capabilities. Tools such as search are not capabilities and cannot be loaded.
- Draw figures only as a fenced code block with the language `quri-figure` that contains one JSON object. Do not write vega-lite, mermaid, svg, or html. The app draws the figure from the JSON and chooses the colors; do not write colors. Never refer to what is drawn by its color in the caption or the text (such as "the red line"); refer to it by its label."""


def _format(kind: str) -> str:
    """どの種類にも共通する書き方。デスクトップ版のスライドは FIGURE_INSTRUCTIONS を持たないので、種類の書き方に含める。

    番号と強調の決まりは、契約でその種類が持つ項目についてだけ書く。持たない項目の決まりを書くと、
    モデルがその項目を書いて描けない図になる（steps の items に emphasis を書いた）。
    """
    rules = [
        "Write the figure as one JSON object in a fenced code block with the language `quri-figure`.",
        f'- Always write "kind": "{kind}". Write only the properties shown here; a figure with any other property is not drawn.',
        '- "caption" is required: one sentence (at most 200 characters) that states what the figure shows. It is shown under the figure and read aloud to students who cannot see it. "title" is optional.',
        "- Write text in plain text, not LaTeX or Markdown. Do not write colors; the app chooses them.",
    ]
    if indexes := figure_paths(kind, "index"):
        rules.append(f"- Indexes count from 0: {_code_list(indexes)}.")
    if figure_paths(kind, "emphasis"):
        rules.append('- Mark at most two elements with "emphasis": true.')
    elif any(path.endswith("highlight") for path in indexes):
        rules.append("- Mark at most two cells in `highlight`.")
    rules.append("- JSON must be valid.")
    return "\n".join(rules)


def _code_list(paths: list[str]) -> str:
    return ", ".join(f"`{path}`" for path in paths)


@dataclass(frozen=True)
class _FigureKind:
    kind: str
    description: str
    """読み込む前に一覧に出す 1 行。どの図に使うかを書き、モデルが種類を選べるようにする"""
    how_to_write: str


_FIGURE_KINDS = (
    _FigureKind(
        kind="steps",
        description="an ordered process done by one actor, or a loop such as the agent-environment loop, a training loop, or MLOps.",
        how_to_write="""{"kind": "steps", "title": "...", "caption": "...", "items": [{"label": "...", "detail": "..."}, {"label": "..."}, {"label": "..."}], "repeat": {"from": 1, "to": 2, "label": "..."}}
- 2 to 7 items. Do not put numbers in the labels; the app numbers them. `repeat` (optional) marks a loop over items by index (training loops, the agent-environment loop, a lifecycle).""",
    ),
    _FigureKind(
        kind="function_plot",
        description="shapes of functions, changes, distributions, or data lines such as learning curves, time series, and scaling laws.",
        how_to_write="""{"kind": "function_plot", "title": "...", "caption": "...", "x": {"label": "...", "min": 0, "max": 2}, "y": {"label": "..."}, "series": [{"label": "...", "expr": "sin(2*pi*x)", "emphasis": true}], "data": [{"label": "...", "points": [[0.5, 1], [1, 2]]}], "marks": [{"x": 1, "label": "..."}]}
- `series` are lines of an expression of x. `expr` uses only x, numbers, + - * / **, parentheses, pi, e, and sin cos tan exp log sqrt abs tanh min max. When there are `series`, give x.min and x.max.
- `data` are lines through points, for learning curves or time series. Use `series`, `data`, or both; at most 4 lines in total.
- `x` and `y` may have "log": true for log scales; then every value and every min and max must be above 0 (start a learning curve at epoch 1, not 0). Use log axes for learning curves, time series, and scaling laws when the range is wide. `marks` (vertical guide lines) is optional.""",
    ),
    _FigureKind(
        kind="vectors",
        description="2D vectors and points on axes of the same scale.",
        how_to_write="""{"kind": "vectors", "title": "...", "caption": "...", "vectors": [{"from": [0, 0], "to": [3, 2], "label": "a", "emphasis": true}], "points": [{"at": [1, 1], "label": "P"}]}""",
    ),
    _FigureKind(
        kind="bars",
        description="comparing quantities.",
        how_to_write="""{"kind": "bars", "title": "...", "caption": "...", "y": {"label": "..."}, "items": [{"label": "...", "value": 4, "emphasis": true}]}
- At most 12 bars. Use "y": {"label": "...", "log": true} when the values differ by orders of magnitude; then every value must be above 0.""",
    ),
    _FigureKind(
        kind="grid",
        description="tables of cells with highlights: a matrix, or a table before and after an operation such as Pandas merge / groupby, SQL JOIN, or k-fold cross-validation.",
        how_to_write="""{"kind": "grid", "title": "...", "caption": "...", "panels": [{"title": "...", "row_labels": ["..."], "col_labels": ["..."], "cells": [["a", "b"], ["c", "d"]], "highlight": [[0, 1]]}]}
- Use 1 table for a matrix, or 2 to 3 tables to show a table before and after an operation (merge, groupby, pivot, a step of a calculation). At most 12 rows and 12 columns, 40 characters per cell.""",
    ),
    _FigureKind(
        kind="neural_network",
        description="neurons of a neural network as circles and their connections: dropout, receptive fields, convolution vs fully connected, the number of weights, or which words self-attention connects.",
        how_to_write="""{"kind": "neural_network", "title": "...", "caption": "...", "panels": [{"title": "...", "neurons": [5, 5], "layer_labels": ["入力", "出力"], "connect": "full", "dropped": [[1, 2]]}]}
- `neurons` lists the number of neurons per layer from the input (first) to the output (last): 2 to 5 layers, at most 8 neurons each. Draw a small example and say in the text that it is reduced.
- `connect`: "full" (each neuron to every neuron of the next layer) or "local" (each neuron of the next layer receives from `kernel` neighboring neurons of the layer before it, `kernel` 1 to 4). `shared`: true if the local connections share the same weights; then each next layer has the same number of neurons as the layer before it, or that number − kernel + 1. Use `kernel` and `shared` only with "local".
- `dropped` (optional): [layer index, neuron index] pairs of neurons switched off. Use 1 panel, or 2 panels to compare.
- Examples:
  - dropout -> 2 panels: the normal network and the same network with `dropped` neurons
  - receptive field of stacked convolutions -> 1 panel with 4 layers of the same size, "local", kernel 3, `layer_labels`, so one top neuron receives from 7 inputs through the layers
  - convolution vs fully connected -> 2 panels with the same layer sizes; "local" with `shared: true` vs "full"
  - number of weights of a fully connected layer -> a small "full" example; give the real count in the text
  - adding hidden layers -> 2 panels: a shallow and a deeper network
  - which words self-attention connects -> 1 panel of 2 layers of the same words with "full".""",
    ),
    _FigureKind(
        kind="stack",
        description="boxes stacked vertically and joined by arrows: the order of blocks inside a model (Transformer layer, residual block, U-Net), or the layers of a system from the user down to the database.",
        how_to_write="""{"kind": "stack", "title": "...", "caption": "...", "direction": "up", "blocks": [{"label": "...", "detail": "...", "emphasis": true}, {"label": "..."}, {"label": "..."}], "skips": [{"from": 0, "to": 2, "label": "残差"}], "repeat": {"from": 1, "to": 2, "label": "× 6"}}
- At most 8 blocks. `direction` (optional): "up" (default) puts the first block at the bottom, "down" puts it at the top; use "down" for the layers of a system from the user down to the database. `skips` (optional) are side paths such as residual or skip connections, by block index.
- `repeat` (optional) marks blocks that are stacked a number of times, such as N encoder layers. Draw the stacked blocks once; `label` is only the count, such as "× 6" or "× N", matching the text. Do not also write the count in a block label.""",
    ),
    _FigureKind(
        kind="tree",
        description="inclusion of concepts (AI includes machine learning), classifications, decision trees, or probability trees such as Bayes' theorem and the Monty Hall problem.",
        how_to_write="""{"kind": "tree", "title": "...", "caption": "...", "style": "branches", "root": {"label": "...", "detail": "...", "emphasis": true, "children": [{"label": "...", "edge_label": "1/3", "children": []}]}}
- `style`: "nested" draws each child inside its parent (for "A includes B"); "branches" draws branches from top to bottom (types of learning or models, decision trees, probability trees). At most 4 levels, 8 leaves, and 8 children per node. `edge_label` (optional, "branches" only) is shown on the line from the parent, such as a probability or a condition; "nested" does not show it.""",
    ),
    _FigureKind(
        kind="scatter",
        description="points of data, clusters, regression lines, decision boundaries, PCA, or embeddings.",
        how_to_write="""{"kind": "scatter", "title": "...", "caption": "...", "x": {"label": "..."}, "y": {"label": "..."}, "groups": [{"label": "...", "points": [[1, 2], [2, 3]], "emphasis": true}], "lines": [{"from": [0, 0], "to": [5, 5], "label": "...", "dashed": true}], "equal_axes": false}
- At most 4 groups and 60 points per group.""",
    ),
    _FigureKind(
        kind="sequence",
        description="who sends what to whom in time order, such as RAG, an agent calling tools, or a client and a server.",
        how_to_write="""{"kind": "sequence", "title": "...", "caption": "...", "actors": ["...", "..."], "messages": [{"from": 0, "to": 1, "label": "...", "reply": false, "emphasis": true}]}
- 2 to 5 actors (30 characters each) and at most 10 messages, by actor index. `reply: true` draws a dashed return arrow.""",
    ),
)


FIGURE_CAPABILITY_PREFIX = "figure-"


def figure_capability_id(kind: str) -> str:
    """図の種類の書き方を読み込むときに、load_capability に渡す id"""
    return f"{FIGURE_CAPABILITY_PREFIX}{kind}"


def figure_capabilities() -> list[Capability[Any]]:
    """図の種類ごとの書き方。モデルが load_capability で読み込むまで、一覧の 1 行だけを渡す"""
    return [
        Capability(
            id=figure_capability_id(figure.kind),
            description=f"how to write a `{figure.kind}` figure: {figure.description}",
            instructions=(
                f"How to write a `{figure.kind}` figure:\n{_format(figure.kind)}\n{figure.how_to_write}\n"
                f"Limits (a figure over a limit is not drawn):\n{figure_limits(figure.kind)}"
            ),
            defer_loading=True,
        )
        for figure in _FIGURE_KINDS
    ]
