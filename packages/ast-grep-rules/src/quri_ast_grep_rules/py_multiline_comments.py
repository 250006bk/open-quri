"""Python の複数行コメントの検出"""

import io
import re
import tokenize

from quri_ast_grep_rules.comment_blocks import MESSAGE, Comment, find_multiline_blocks
from quri_ast_grep_rules.findings import Finding, LineRange

RULE_ID = "py-multiline-comment"

TOOL_DIRECTIVE = re.compile(
    r"^#\s*(?:noqa\b|type:|pragma\b|pyright:|mypy:|ruff:|fmt:|isort:|pylint:|ast-grep-ignore\b)"
)
# PEP 263 の宣言は 1 行目か 2 行目にだけ書ける
ENCODING_DECLARATION = re.compile(r"^#.*?coding[:=]")


def applies_to(path: str) -> bool:
    return path.endswith(".py")


def find_multiline_comments(source: str) -> list[LineRange]:
    comments = [comment for comment in _comments(source) if not _is_exempt(comment)]
    return find_multiline_blocks(source, comments)


def _comments(source: str):
    for token in tokenize.generate_tokens(io.StringIO(source).readline):
        if token.type == tokenize.COMMENT:
            row, column = token.start
            yield Comment(row, column, token.string)


def _is_exempt(comment: Comment) -> bool:
    if TOOL_DIRECTIVE.match(comment.text):
        return True
    if comment.row == 1 and comment.text.startswith("#!"):
        return True
    return comment.row <= 2 and ENCODING_DECLARATION.match(comment.text) is not None


def check_file(path: str) -> list[Finding]:
    with tokenize.open(path) as file:
        source = file.read()
    return [
        Finding(path=path, lines=lines, rule_id=RULE_ID, message=MESSAGE)
        for lines in find_multiline_comments(source)
    ]
