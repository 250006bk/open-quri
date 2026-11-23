"""git diff からの追加行の読み取りと、追加行に掛かる違反の絞り込み

差分は `git diff -U0` の出力を前提にする。文脈の行が無いので、hunk の新しい側の範囲がそのまま追加行になる。
"""

import re

from quri_lint_rules.findings import Finding

NEW_FILE_HEADER = re.compile(r"^\+\+\+ (?:b/(?P<path>.+)|/dev/null)$")
HUNK_HEADER = re.compile(r"^@@ -\S+ \+(?P<start>\d+)(?:,(?P<count>\d+))? @@")


def parse_added_lines(diff: str) -> dict[str, set[int]]:
    added: dict[str, set[int]] = {}
    path: str | None = None
    previous = ""
    for line in diff.splitlines():
        # 追加行の中身が "++ b/…" でも見出しと取り違えないよう、"--- " の直後だけを見出しとする
        header = NEW_FILE_HEADER.match(line) if previous.startswith("--- ") else None
        previous = line
        if header:
            path = header["path"]
        elif path and (hunk := HUNK_HEADER.match(line)):
            start = int(hunk["start"])
            count = int(hunk["count"] or 1)
            if count:
                added.setdefault(path, set()).update(range(start, start + count))
    return added


def on_added_lines(findings: list[Finding], added: dict[str, set[int]]) -> list[Finding]:
    return [finding for finding in findings if _touches_added_line(finding, added)]


def _touches_added_line(finding: Finding, added: dict[str, set[int]]) -> bool:
    lines = added.get(finding.path, set())
    return any(row in lines for row in range(finding.lines.start, finding.lines.end + 1))
