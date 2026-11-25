"""Python の複数行コメントの検出

ESLint の no-multiline-comment と同じく、改行 1 つだけで隔てたコメントを 1 塊と数える。
"""

import io
import re
import tokenize

from quri_ast_grep_rules.findings import Finding, LineRange

RULE_ID = "py-multiline-comment"
MESSAGE = (
    "Keep each comment block to one line. "
    "Express anything longer through names, types, tests, or the PR description."
)

TOOL_DIRECTIVE = re.compile(
    r"^#\s*(?:noqa\b|type:|pragma\b|pyright:|mypy:|ruff:|fmt:|isort:|pylint:|ast-grep-ignore\b)"
)
# PEP 263 の宣言は 1 行目か 2 行目にだけ書ける
ENCODING_DECLARATION = re.compile(r"^#.*?coding[:=]")


def find_multiline_comments(source: str) -> list[LineRange]:
    lines = source.splitlines()
    blocks: list[LineRange] = []
    for row, column, text in _comments(source):
        if _is_exempt(row, text):
            continue
        previous = blocks[-1] if blocks else None
        starts_line = lines[row - 1][:column].strip() == ""
        if previous and previous.end == row - 1 and starts_line:
            blocks[-1] = LineRange(previous.start, row)
        else:
            blocks.append(LineRange(row, row))
    return [block for block in blocks if block.end > block.start]


def _comments(source: str):
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT:
            row, column = token.start
            yield row, column, token.string


def _is_exempt(row: int, text: str) -> bool:
    if TOOL_DIRECTIVE.match(text):
        return True
    if row == 1 and text.startswith("#!"):
        return True
    return row <= 2 and ENCODING_DECLARATION.match(text) is not None


def check_file(path: str) -> list[Finding]:
    with tokenize.open(path) as file:
        source = file.read()
    return [
        Finding(path=path, lines=lines, rule_id=RULE_ID, message=MESSAGE)
        for lines in find_multiline_comments(source)
    ]
