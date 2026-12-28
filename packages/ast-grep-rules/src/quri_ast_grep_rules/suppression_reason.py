"""理由のない ast-grep の抑制コメントの検出

ast-grep の抑制コメントは理由を求めないので、画面のファイルでは「 -- 理由」を必須にする。
"""

import re
from pathlib import Path

from quri_ast_grep_rules import ast_grep
from quri_ast_grep_rules.findings import Finding, LineRange

RULE_ID = "ui-suppression-reason"
MESSAGE = "Add a reason after ' -- ' to the ast-grep-ignore comment."

LANGUAGES = {".tsx": "tsx", ".ts": "ts", ".html": "html", ".css": "css"}
# ast-grep が抑制と読むのは、コメントの最初の語が ast-grep-ignore のときだけ
SUPPRESSION = re.compile(
    r"^(?://|/\*|<!--)\s*ast-grep-ignore\b(?P<rest>.*?)(?:\*/|-->)?$", re.DOTALL
)
REASON = re.compile(r"\s--\s+\S")


def applies_to(path: str) -> bool:
    return Path(path).suffix in LANGUAGES


def check_file(path: str) -> list[Finding]:
    source = Path(path).read_text(encoding="utf-8")
    # 変更したファイルの数だけ ast-grep を起動しないよう、抑制コメントのないファイルは構文を読まない
    if "ast-grep-ignore" not in source:
        return []
    return [
        Finding(
            path=path, lines=LineRange(comment.row, comment.row), rule_id=RULE_ID, message=MESSAGE
        )
        for comment in ast_grep.comments(source, LANGUAGES[Path(path).suffix])
        if _lacks_reason(comment.text)
    ]


def _lacks_reason(text: str) -> bool:
    suppression = SUPPRESSION.match(text)
    return suppression is not None and REASON.search(suppression["rest"]) is None
