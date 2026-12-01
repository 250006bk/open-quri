"""このパッケージの ast-grep のルールでの走査"""

import json
import subprocess
from pathlib import Path

from quri_ast_grep_rules.comment_blocks import Comment
from quri_ast_grep_rules.findings import Finding, LineRange

# uv の editable install で src を直接読むので、ソースの位置からパッケージの根を辿れる
SGCONFIG = Path(__file__).resolve().parents[2] / "sgconfig.yml"
# scan は error の違反が見つかると 1 で終わる。それ以外の 0 でない値は走査の失敗
FOUND_ERRORS = 1
# run は 1 つも一致しないと 1 で終わる。それ以外の 0 でない値は走査の失敗
NO_MATCH = 1


def scan(paths: list[str]) -> list[Finding]:
    if not paths:
        return []
    matches = _matches(
        ["scan", "--json=stream", "--config", str(SGCONFIG), "--", *paths], FOUND_ERRORS
    )
    return [_to_finding(match) for match in matches]


def comments(source: str, language: str) -> list[Comment]:
    """source の中の、構文上のコメントを返す。文字列やブロックスカラーの中の # は含まない"""
    # scan は # ast-grep-ignore の次の行の一致を除くので、抑制コメントを解釈しない run で取り出す
    args = ["run", "--json=stream", "--lang", language, "--kind", "comment", "--stdin"]
    return [_to_comment(match) for match in _matches(args, NO_MATCH, source)]


def _matches(args: list[str], benign_exit_code: int, stdin: str | None = None) -> list[dict]:
    result = subprocess.run(
        ["ast-grep", *args],
        input=stdin,
        capture_output=True,
        encoding="utf-8",
    )
    if result.returncode not in (0, benign_exit_code):
        raise subprocess.CalledProcessError(
            result.returncode, result.args, result.stdout, result.stderr
        )
    return [json.loads(line) for line in result.stdout.splitlines()]


def _to_finding(match: dict) -> Finding:
    span = match["range"]
    return Finding(
        path=match["file"],
        lines=LineRange(span["start"]["line"] + 1, span["end"]["line"] + 1),
        rule_id=match["ruleId"],
        message=match["message"],
    )


def _to_comment(match: dict) -> Comment:
    start = match["range"]["start"]
    return Comment(row=start["line"] + 1, column=start["column"], text=match["text"])
