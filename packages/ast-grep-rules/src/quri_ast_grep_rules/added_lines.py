"""git diff からの追加行の読み取りと、追加行に掛かる違反の絞り込み

差分は `git diff --dst-prefix=b/` の出力を前提にする。hunk の本体を読み、文脈の行を除いた + の行だけを追加行と数える。
"""

import re
from collections.abc import Iterator

from quri_ast_grep_rules.findings import Finding

NEW_FILE_HEADER = "+++ "
DELETED_FILE = "/dev/null"
HUNK_HEADER = re.compile(r"^@@ -\d+(?:,(?P<old>\d+))? \+(?P<start>\d+)(?:,(?P<new>\d+))? @@")
# 「\ No newline at end of file」の行で、どちらの側の行にも数えない
NO_NEWLINE_MARKER = "\\"
# git が引用符で囲んだパスに使う C 言語の形のエスケープ。\ooo は UTF-8 の 1 バイト
QUOTED_ESCAPE = re.compile(rb"\\(?:(?P<octal>[0-7]{3})|(?P<char>.))", re.DOTALL)
C_ESCAPES = {b"a": 7, b"b": 8, b"t": 9, b"n": 10, b"v": 11, b"f": 12, b"r": 13, b'"': 34, b"\\": 92}


def parse_added_lines(diff: str) -> dict[str, set[int]]:
    added: dict[str, set[int]] = {}
    path: str | None = None
    lines = iter(diff.split("\n"))
    for line in lines:
        # hunk の本体は _added_rows が読み切るので、ここに来る "+++ " の行はファイルの見出しに限る
        if line.startswith(NEW_FILE_HEADER):
            path = _new_path(line.removeprefix(NEW_FILE_HEADER))
        elif path and (hunk := HUNK_HEADER.match(line)):
            rows = _added_rows(lines, hunk)
            if rows:
                added.setdefault(path, set()).update(rows)
    return added


def _added_rows(lines: Iterator[str], hunk: re.Match[str]) -> set[int]:
    old_remaining = int(hunk["old"] or 1)
    new_remaining = int(hunk["new"] or 1)
    row = int(hunk["start"])
    rows: set[int] = set()
    while old_remaining or new_remaining:
        line = next(lines, None)
        if line is None:
            break
        if line.startswith(NO_NEWLINE_MARKER):
            continue
        if line.startswith("+"):
            rows.add(row)
            row += 1
            new_remaining -= 1
        elif line.startswith("-"):
            old_remaining -= 1
        else:
            row += 1
            old_remaining -= 1
            new_remaining -= 1
    return rows


def _new_path(name: str) -> str | None:
    if name == DELETED_FILE:
        return None
    if name.startswith('"'):
        name = _unquote(name)
    else:
        # git は空白を含むパスの見出しの末尾にタブを足す
        name = name.removesuffix("\t")
    return name.removeprefix("b/")


def _unquote(quoted: str) -> str:
    raw = quoted[1:-1].encode("utf-8", "surrogateescape")
    unescaped = QUOTED_ESCAPE.sub(_unescape, raw)
    return unescaped.decode("utf-8", "surrogateescape")


def _unescape(escape: re.Match[bytes]) -> bytes:
    if escape["octal"]:
        return bytes([int(escape["octal"], 8)])
    return bytes([C_ESCAPES[escape["char"]]])


def on_added_lines(findings: list[Finding], added: dict[str, set[int]]) -> list[Finding]:
    return [finding for finding in findings if _touches_added_line(finding, added)]


def _touches_added_line(finding: Finding, added: dict[str, set[int]]) -> bool:
    lines = added.get(finding.path, set())
    return any(row in lines for row in range(finding.lines.start, finding.lines.end + 1))
