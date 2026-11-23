"""git diff からの追加行の読み取りと、追加行に掛かる違反の絞り込み

差分は `git diff -U0 --dst-prefix=b/` の出力を前提にする。文脈の行が無いので、hunk の新しい側の範囲がそのまま追加行になる。
"""

import re

from quri_lint_rules.findings import Finding

NEW_FILE_HEADER = "+++ "
DELETED_FILE = "/dev/null"
HUNK_HEADER = re.compile(r"^@@ -\S+ \+(?P<start>\d+)(?:,(?P<count>\d+))? @@")
# git が引用符で囲んだパスに使う C 言語の形のエスケープ。\ooo は UTF-8 の 1 バイト
QUOTED_ESCAPE = re.compile(rb"\\(?:(?P<octal>[0-7]{3})|(?P<char>.))", re.DOTALL)
C_ESCAPES = {b"a": 7, b"b": 8, b"t": 9, b"n": 10, b"v": 11, b"f": 12, b"r": 13, b'"': 34, b"\\": 92}


def parse_added_lines(diff: str) -> dict[str, set[int]]:
    added: dict[str, set[int]] = {}
    path: str | None = None
    previous = ""
    for line in diff.split("\n"):
        # 追加行の中身が "++ b/…" でも見出しと取り違えないよう、"--- " の直後だけを見出しとする
        is_header = line.startswith(NEW_FILE_HEADER) and previous.startswith("--- ")
        previous = line
        if is_header:
            path = _new_path(line.removeprefix(NEW_FILE_HEADER))
        elif path and (hunk := HUNK_HEADER.match(line)):
            start = int(hunk["start"])
            count = int(hunk["count"] or 1)
            if count:
                added.setdefault(path, set()).update(range(start, start + count))
    return added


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
