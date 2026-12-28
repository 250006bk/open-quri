"""check-ast-grep-rules のコマンド

base から分岐した後に追加した行に掛かる違反だけを報告する。既存の違反を凍結するファイルは持たない。
"""

import argparse
import os
import re
import subprocess
import sys

from quri_ast_grep_rules import (
    ast_grep,
    py_multiline_comments,
    suppression_reason,
    yaml_multiline_comments,
)
from quri_ast_grep_rules.added_lines import on_added_lines, parse_added_lines
from quri_ast_grep_rules.annotations import format_annotation

# git のオプションとして解釈させないよう、- で始まる値と、ref に使わない文字を含む値を拒む
REVISION = re.compile(r"^(?!-)[A-Za-z0-9_./~^-]+$")
# argparse が引数の誤りで終わるときと同じ値
USAGE_ERROR = 2
# ast-grep で書けないルール。それぞれ applies_to で対象のパスを選び、check_file で違反を返す
SCRIPT_RULES = (py_multiline_comments, suppression_reason, yaml_multiline_comments)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="check-ast-grep-rules",
        description="Report lint violations on the lines added since the merge base with BASE.",
    )
    parser.add_argument("base", help="the commit or ref the change is compared against")
    parser.add_argument(
        "paths", nargs="*", help="limit the check to these paths (default: the whole repository)"
    )
    args = parser.parse_args(argv)
    base = args.base
    if not REVISION.match(base):
        print(f"check-ast-grep-rules: not a commit or ref: {base!r}", file=sys.stderr)
        return USAGE_ERROR

    os.chdir(_git("rev-parse", "--show-toplevel").strip())
    added = parse_added_lines(_added_lines_diff(base, args.paths))
    paths = sorted(added)
    findings = ast_grep.scan(paths) + [
        finding
        for path in paths
        for rule in SCRIPT_RULES
        if rule.applies_to(path)
        for finding in rule.check_file(path)
    ]
    reported = on_added_lines(findings, added)
    for finding in reported:
        print(format_annotation(finding))
    return 1 if reported else 0


def _added_lines_diff(base: str, paths: list[str]) -> str:
    # 読むのは作業ツリーのファイルなので作業ツリーと比べ、見出しと rename の扱いは git の設定に依らず明示する
    return _git(
        "-c",
        "core.quotePath=false",
        "diff",
        "--merge-base",
        "--unified=0",
        "--no-color",
        "--no-ext-diff",
        "--no-textconv",
        "--src-prefix=a/",
        "--dst-prefix=b/",
        "--find-renames",
        "--ignore-submodules",
        "--diff-filter=d",
        base,
        "--",
        *paths,
    )


def _git(*args: str) -> str:
    return subprocess.run(
        ["git", *args],
        check=True,
        capture_output=True,
        encoding="utf-8",
        errors="surrogateescape",
    ).stdout


if __name__ == "__main__":
    sys.exit(main())
