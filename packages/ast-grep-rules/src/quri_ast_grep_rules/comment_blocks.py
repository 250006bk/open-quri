"""コメントの塊の数え方

ESLint の no-multiline-comment と同じく、改行 1 つだけで隔てたコメントを 1 塊と数える。
"""

from collections.abc import Iterable
from dataclasses import dataclass

from quri_ast_grep_rules.findings import LineRange

MESSAGE = (
    "Keep each comment block to one line. "
    "Express anything longer through names, types, tests, or the PR description."
)


@dataclass(frozen=True)
class Comment:
    """1 始まりの行と、0 始まりの文字単位の列にあるコメント。text は # を含む"""

    row: int
    column: int
    text: str


def find_multiline_blocks(source: str, comments: Iterable[Comment]) -> list[LineRange]:
    lines = source.splitlines()
    blocks: list[LineRange] = []
    for comment in comments:
        previous = blocks[-1] if blocks else None
        starts_line = lines[comment.row - 1][: comment.column].strip() == ""
        if previous and previous.end == comment.row - 1 and starts_line:
            blocks[-1] = LineRange(previous.start, comment.row)
        else:
            blocks.append(LineRange(comment.row, comment.row))
    return [block for block in blocks if block.end > block.start]
