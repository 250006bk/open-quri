"""GitHub Actions のワークフローの複数行コメントの検出"""

import re

from quri_ast_grep_rules import ast_grep
from quri_ast_grep_rules.comment_blocks import MESSAGE, Comment, find_multiline_blocks
from quri_ast_grep_rules.findings import Finding, LineRange

RULE_ID = "yaml-multiline-comment"

WORKFLOW = re.compile(r"^\.github/workflows/[^/]+\.ya?ml$")
TOOL_DIRECTIVE = re.compile(r"^#\s*(?:yaml-language-server:|yamllint\b|zizmor:|ast-grep-ignore\b)")


def applies_to(path: str) -> bool:
    return WORKFLOW.match(path) is not None


def find_multiline_comments(source: str) -> list[LineRange]:
    comments = [comment for comment in ast_grep.comments(source, "yaml") if not _is_exempt(comment)]
    return find_multiline_blocks(source, comments)


def _is_exempt(comment: Comment) -> bool:
    return TOOL_DIRECTIVE.match(comment.text) is not None


def check_file(path: str) -> list[Finding]:
    with open(path, encoding="utf-8") as file:
        source = file.read()
    return [
        Finding(path=path, lines=lines, rule_id=RULE_ID, message=MESSAGE)
        for lines in find_multiline_comments(source)
    ]
