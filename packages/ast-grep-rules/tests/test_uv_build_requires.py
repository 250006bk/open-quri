"""check-uv-build-requires のテスト。ビルド用の依存を、CI の uv の設定で wheel に限ったものだけにすることを確かめる"""

import subprocess
from pathlib import Path

import pytest

from quri_ast_grep_rules.uv_build_requires import (
    BuildPolicy,
    load_policy,
    main,
    policy_problems,
    unlisted_build_requirements,
)

UV_CI_TOML = """
no-build-package = ["hatchling", "packaging"]
build-constraint-dependencies = ["hatchling==1.33.0", "packaging==26.4"]
"""
POLICY = BuildPolicy(
    wheel_only=frozenset({"hatchling", "packaging"}),
    pinned={"hatchling": "1.33.0", "packaging": "26.4"},
)


def _pyproject(requires: str | None) -> str:
    project = '[project]\nname = "app"\nversion = "0.1.0"\n'
    if requires is None:
        return project
    return (
        project + f'\n[build-system]\nrequires = [{requires}]\nbuild-backend = "hatchling.build"\n'
    )


def _write(path: Path, content: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)
    return path


def test_load_policy_reads_wheel_only_packages_and_pinned_versions(tmp_path: Path) -> None:
    assert load_policy(_write(tmp_path / "uv-ci.toml", UV_CI_TOML)) == POLICY


@pytest.mark.parametrize("requires", ['"hatchling"', '"hatchling>=1.20"', '"Hatchling"'])
def test_build_requirements_in_the_policy_are_allowed(tmp_path: Path, requires: str) -> None:
    pyproject = _write(tmp_path / "pyproject.toml", _pyproject(requires))
    assert unlisted_build_requirements(pyproject, POLICY) == []


def test_a_build_requirement_outside_the_policy_is_reported(tmp_path: Path) -> None:
    pyproject = _write(tmp_path / "pyproject.toml", _pyproject('"hatchling", "docopt"'))
    assert unlisted_build_requirements(pyproject, POLICY) == ["docopt"]


def test_a_project_without_a_build_system_is_allowed(tmp_path: Path) -> None:
    pyproject = _write(tmp_path / "pyproject.toml", _pyproject(None))
    assert unlisted_build_requirements(pyproject, POLICY) == []


def test_every_wheel_only_package_must_be_pinned_and_every_pin_must_be_wheel_only() -> None:
    policy = BuildPolicy(
        wheel_only=frozenset({"hatchling", "pathspec"}),
        pinned={"hatchling": "1.33.0", "pluggy": "1.7.0"},
    )
    assert policy_problems(policy) == [
        "pathspec is wheel-only but has no pinned version in build-constraint-dependencies",
        "pluggy is pinned in build-constraint-dependencies but is not in no-build-package",
    ]


def test_a_consistent_policy_has_no_problems() -> None:
    assert policy_problems(POLICY) == []


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    subprocess.run(["git", "init", "--quiet", str(tmp_path)], check=True)
    _write(tmp_path / ".github" / "uv-ci.toml", UV_CI_TOML)
    monkeypatch.chdir(tmp_path)
    return tmp_path


def test_main_checks_every_tracked_pyproject_by_default(
    repo: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    _write(repo / "apps" / "api" / "pyproject.toml", _pyproject('"hatchling"'))
    _write(repo / "packages" / "core" / "pyproject.toml", _pyproject('"hatchling", "docopt"'))
    subprocess.run(["git", "-C", str(repo), "add", "--all"], check=True)
    monkeypatch.chdir(repo / "apps")

    assert main([]) == 1

    out = capsys.readouterr().out
    assert "file=packages/core/pyproject.toml" in out
    assert "docopt" in out
    assert "apps/api" not in out


def test_main_reports_an_inconsistent_policy(
    repo: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _write(repo / ".github" / "uv-ci.toml", 'no-build-package = ["hatchling"]\n')
    subprocess.run(["git", "-C", str(repo), "add", "--all"], check=True)

    assert main([]) == 1
    assert "file=.github/uv-ci.toml" in capsys.readouterr().out


@pytest.mark.parametrize("path", ["../outside/pyproject.toml", ".github/uv-ci.toml"])
def test_main_refuses_a_path_that_is_not_a_pyproject_in_the_repository(
    repo: Path, path: str, capsys: pytest.CaptureFixture[str]
) -> None:
    _write(repo.parent / "outside" / "pyproject.toml", _pyproject('"docopt"'))

    assert main([path]) == 2
    assert "not a pyproject.toml in the repository" in capsys.readouterr().err


@pytest.mark.parametrize(
    "constraint",
    ["hatchling==1.*", "hatchling>=1.33", "hatchling==1.33.0,<2", "hatchling"],
)
def test_only_a_single_exact_version_counts_as_pinned(tmp_path: Path, constraint: str) -> None:
    config = f'no-build-package = ["hatchling"]\nbuild-constraint-dependencies = ["{constraint}"]\n'
    policy = load_policy(_write(tmp_path / "uv-ci.toml", config))
    assert policy.pinned == {}
    assert policy_problems(policy) == [
        "hatchling is wheel-only but has no pinned version in build-constraint-dependencies"
    ]
