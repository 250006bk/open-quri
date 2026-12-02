"""check-uv-build-requires のコマンド

自前のパッケージをビルドするときに uv が入れるビルド用の依存 (build-system.requires) は、uv.lock に載らない。
CI の uv の設定 (.github/uv-ci.toml) で版を決めて wheel に限ったものだけを、build-system.requires に書けるようにする。
"""

import argparse
import sys
import tomllib
from dataclasses import dataclass
from pathlib import Path

from packaging.requirements import Requirement
from packaging.utils import canonicalize_name

from quri_ast_grep_rules import repository
from quri_ast_grep_rules.annotations import format_annotation
from quri_ast_grep_rules.findings import Finding, LineRange

UV_CI_CONFIG = Path(".github/uv-ci.toml")
RULE_ID = "uv-build-requires-wheel-only"


@dataclass(frozen=True)
class BuildPolicy:
    """ビルド用の依存のうち、wheel に限るもの (no-build-package) と、その版 (build-constraint-dependencies)"""

    wheel_only: frozenset[str]
    pinned: dict[str, str]


def load_policy(path: Path) -> BuildPolicy:
    with path.open("rb") as file:
        config = tomllib.load(file)
    constraints = [Requirement(text) for text in config.get("build-constraint-dependencies", [])]
    versions = {canonicalize_name(c.name): _exact_version(c) for c in constraints}
    return BuildPolicy(
        wheel_only=frozenset(
            canonicalize_name(name) for name in config.get("no-build-package", [])
        ),
        pinned={name: version for name, version in versions.items() if version is not None},
    )


# 版を 1 つに決めるのは、ワイルドカードのない == (か ===) 1 つだけの指定。==1.* や範囲は決まらない
def _exact_version(requirement: Requirement) -> str | None:
    specifiers = list(requirement.specifier)
    if len(specifiers) != 1:
        return None
    (specifier,) = specifiers
    if specifier.operator not in ("==", "===") or "*" in specifier.version:
        return None
    return specifier.version


def policy_problems(policy: BuildPolicy) -> list[str]:
    """wheel に限るものと版を決めたものが一致しなければ、その食い違いを返す"""
    unpinned = [
        f"{name} is wheel-only but has no pinned version in build-constraint-dependencies"
        for name in sorted(policy.wheel_only - policy.pinned.keys())
    ]
    not_wheel_only = [
        f"{name} is pinned in build-constraint-dependencies but is not in no-build-package"
        for name in sorted(policy.pinned.keys() - policy.wheel_only)
    ]
    return unpinned + not_wheel_only


def unlisted_build_requirements(pyproject: Path, policy: BuildPolicy) -> list[str]:
    """pyproject の build-system.requires のうち、wheel に限っていないものの名前を返す"""
    with pyproject.open("rb") as file:
        requires = tomllib.load(file).get("build-system", {}).get("requires", [])
    names = {canonicalize_name(Requirement(text).name) for text in requires}
    return sorted(names - policy.wheel_only)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="check-uv-build-requires",
        description="Report build requirements that the CI uv configuration does not pin to wheels.",
    )
    parser.add_argument(
        "paths",
        nargs="*",
        help="pyproject.toml files to check (default: every tracked pyproject.toml)",
    )
    args = parser.parse_args(argv)

    root = repository.root()
    outside = [
        p for p in args.paths if not repository.is_named_file_in(Path(p), "pyproject.toml", root)
    ]
    if outside:
        print(
            f"check-uv-build-requires: not a pyproject.toml in the repository: {outside[0]!r}",
            file=sys.stderr,
        )
        return repository.USAGE_ERROR
    pyprojects = [Path(p) for p in args.paths] or repository.tracked_files("pyproject.toml", root)
    policy = load_policy(root / UV_CI_CONFIG)

    findings = [_finding(UV_CI_CONFIG, problem) for problem in policy_problems(policy)] + [
        _finding(
            pyproject,
            f"build-system.requires has {name}, which {UV_CI_CONFIG} does not pin to a wheel.",
        )
        for pyproject in pyprojects
        for name in unlisted_build_requirements(pyproject, policy)
    ]
    for finding in findings:
        print(format_annotation(finding))
    return 1 if findings else 0


def _finding(path: Path, message: str) -> Finding:
    return Finding(path=str(path), lines=LineRange(1, 1), rule_id=RULE_ID, message=message)
