"""check-ci-filters のコマンド

ci.yml の changes ジョブの filters が、pnpm と uv の workspace のすべてのパッケージのディレクトリを覆っていることを確かめる。
パッケージを足したのに filters に足し忘れると、そのパッケージだけを変えた PR で、どの検査も流れなくなるため。
"""

import argparse
import tomllib
from collections.abc import Iterable, Iterator
from pathlib import Path

import yaml

from quri_ast_grep_rules import repository
from quri_ast_grep_rules.annotations import format_annotation
from quri_ast_grep_rules.findings import Finding, LineRange

CI_WORKFLOW = Path(".github/workflows/ci.yml")
PATHS_FILTER = "dorny/paths-filter@"
GLOB_CHARACTERS = "*?[{"
RULE_ID = "ci-filters-cover-packages"


def package_directories(root: Path) -> list[str]:
    """pnpm-workspace.yaml の packages と、ルートの pyproject.toml の uv workspace の members のディレクトリを返す"""
    workspace = yaml.safe_load((root / "pnpm-workspace.yaml").read_text()) or {}
    with (root / "pyproject.toml").open("rb") as file:
        members = tomllib.load(file).get("tool", {}).get("uv", {}).get("workspace", {})
    directories = {
        *_matching_directories(root, workspace.get("packages", []), "package.json"),
        *_matching_directories(root, members.get("members", []), "pyproject.toml"),
    }
    return sorted(directories)


def filter_patterns(workflow: Path) -> list[str]:
    """workflow のすべての dorny/paths-filter のステップの filters のパターンを、書かれた順に重ねずに返す"""
    jobs = yaml.safe_load(workflow.read_text()).get("jobs", {})
    patterns = [
        pattern
        for job in jobs.values()
        for step in job.get("steps", [])
        if str(step.get("uses", "")).startswith(PATHS_FILTER)
        for rules in (yaml.safe_load(step["with"]["filters"]) or {}).values()
        for pattern in _flatten(rules)
    ]
    return list(dict.fromkeys(patterns))


def uncovered_directories(
    directories: Iterable[str], patterns: Iterable[str], always_checked: Iterable[str]
) -> list[str]:
    """'D/**' か祖先の 'A/**' のパターンがないディレクトリを返す。毎回の変更で検査するものは除く"""
    bases = [p.removesuffix("/**") for p in patterns if p.endswith("/**") and not p.startswith("!")]
    skipped = set(always_checked)
    return [
        directory
        for directory in directories
        if directory not in skipped
        and not any(directory == base or directory.startswith(f"{base}/") for base in bases)
    ]


def stale_patterns(patterns: Iterable[str], root: Path) -> list[str]:
    """リポジトリにないパスを指すパターン (名前を変えたパッケージの古いパターンなど) を返す"""
    return [
        pattern
        for pattern in dict.fromkeys(patterns)
        if not pattern.startswith("!")
        and (fixed := _fixed_part(pattern))
        and not (root / fixed).exists()
    ]


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="check-ci-filters",
        description="Check that the changes job of ci.yml covers every package directory of the workspaces.",
    )
    parser.add_argument(
        "--always-checked",
        action="append",
        default=[],
        metavar="DIRECTORY",
        help="a package directory that a job checks on every change, so no filter needs to cover it",
    )
    args = parser.parse_args(argv)

    root = repository.root()
    directories = package_directories(root)
    patterns = filter_patterns(root / CI_WORKFLOW)
    problems = [
        f"{directory} is a package directory, but no filter of the changes job covers it with '{directory}/**'."
        for directory in uncovered_directories(directories, patterns, args.always_checked)
    ]
    problems += [
        f"{directory} is given with --always-checked, but it is not a package directory."
        for directory in args.always_checked
        if directory not in directories
    ]
    problems += [
        f"{pattern} matches nothing in the repository."
        for pattern in stale_patterns(patterns, root)
    ]
    for problem in problems:
        print(
            format_annotation(
                Finding(
                    path=str(CI_WORKFLOW), lines=LineRange(1, 1), rule_id=RULE_ID, message=problem
                )
            )
        )
    return 1 if problems else 0


def _matching_directories(root: Path, patterns: Iterable[str], manifest: str) -> Iterator[str]:
    for pattern in patterns:
        if pattern.startswith("!"):
            continue
        for directory in root.glob(pattern):
            if (directory / manifest).is_file():
                yield directory.relative_to(root).as_posix()


def _flatten(rules: object) -> Iterator[str]:
    if isinstance(rules, str):
        yield rules
    elif isinstance(rules, list):
        for rule in rules:
            yield from _flatten(rule)
    elif isinstance(rules, dict):
        for rule in rules.values():
            yield from _flatten(rule)


# グロブの文字より前の、決まったパス。グロブがなければパターン全体、決まったディレクトリがなければ空
def _fixed_part(pattern: str) -> str:
    first_glob = min((pattern.find(c) for c in GLOB_CHARACTERS if c in pattern), default=-1)
    if first_glob == -1:
        return pattern
    return pattern[: pattern.rfind("/", 0, first_glob) + 1].rstrip("/")
