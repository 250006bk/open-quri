"""check-added-lines のコマンド

base から分岐した後に追加した行に掛かる違反だけを報告する。既存の違反を凍結するファイルは持たない。
"""

import argparse
import os
import re
import subprocess
import sys

from quri_lint_rules import ast_grep, multiline_comments
from quri_lint_rules.added_lines import on_added_lines, parse_added_lines
from quri_lint_rules.annotations import format_annotation

# git のオプションとして解釈させないよう、- で始まる値と、ref に使わない文字を含む値を拒む
REVISION = re.compile(r"^(?!-)[A-Za-z0-9_./~^-]+$")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="check-added-lines",
        description="Report lint violations on the lines added since the merge base with BASE.",
    )
    parser.add_argument(
        "base", type=_revision, help="the commit or ref the change is compared against"
    )
    args = parser.parse_args(argv)

    os.chdir(_git("rev-parse", "--show-toplevel").strip())
    added = parse_added_lines(_added_lines_diff(args.base))
    paths = sorted(added)
    findings = ast_grep.scan(paths) + [
        finding
        for path in paths
        if path.endswith(".py")
        for finding in multiline_comments.check_file(path)
    ]
    reported = on_added_lines(findings, added)
    for finding in reported:
        print(format_annotation(finding))
    return 1 if reported else 0


def _revision(value: str) -> str:
    if not REVISION.match(value):
        raise argparse.ArgumentTypeError(f"not a commit or ref: {value!r}")
    return value


def _added_lines_diff(base: str) -> str:
    # 作業ツリーのファイルを読むので、HEAD ではなく作業ツリーと比べて行番号を揃える
    return _git(
        "-c",
        "core.quotePath=false",
        "diff",
        "--merge-base",
        "--unified=0",
        "--no-color",
        "--no-ext-diff",
        "--ignore-submodules",
        "--diff-filter=d",
        base,
        "--",
    )


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout


if __name__ == "__main__":
    sys.exit(main())
