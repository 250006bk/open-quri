"""check-ci-filters のテスト。ci.yml の changes の filters が、すべてのパッケージのディレクトリを覆っていることを確かめる"""

import subprocess
from pathlib import Path

import pytest

from quri_ast_grep_rules.ci_filters import (
    filter_patterns,
    main,
    package_directories,
    stale_patterns,
    uncovered_directories,
)

CI_YML = """
name: CI
on: pull_request
jobs:
  changes:
    runs-on: ubuntu-latest
    steps:
      - id: filter
        uses: dorny/paths-filter@ceb8a2b8f2d89434be7ff52d3de7ec3738c5cc9d # v4.0.3
        with:
          filters: |
            web:
              - &shared
                - 'pnpm-lock.yaml'
              - 'apps/web/**'
              - 'packages/contracts/**'
              - '!packages/contracts/py_models/**'
      - id: python
        uses: dorny/paths-filter@ceb8a2b8f2d89434be7ff52d3de7ec3738c5cc9d # v4.0.3
        with:
          filters: |
            apps/api:
              - 'apps/api/**'
"""


def _write(path: Path, content: str) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(content)
    return path


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    subprocess.run(["git", "init", "--quiet", str(tmp_path)], check=True)
    _write(tmp_path / "pnpm-workspace.yaml", "packages:\n  - 'apps/*'\n  - 'packages/*'\n")
    _write(
        tmp_path / "pyproject.toml",
        '[tool.uv.workspace]\nmembers = ["apps/api", "packages/contracts"]\n',
    )
    _write(tmp_path / "pnpm-lock.yaml", "")
    _write(tmp_path / "apps" / "web" / "package.json", "{}")
    _write(tmp_path / "apps" / "api" / "pyproject.toml", "")
    _write(tmp_path / "packages" / "contracts" / "package.json", "{}")
    _write(tmp_path / "packages" / "contracts" / "pyproject.toml", "")
    _write(tmp_path / "packages" / "notes" / "README.md", "")
    _write(tmp_path / ".github" / "workflows" / "ci.yml", CI_YML)
    monkeypatch.chdir(tmp_path)
    return tmp_path


def test_package_directories_come_from_the_pnpm_and_uv_workspaces(repo: Path) -> None:
    assert package_directories(repo) == ["apps/api", "apps/web", "packages/contracts"]


def test_filter_patterns_are_collected_from_every_paths_filter_step(repo: Path) -> None:
    patterns = filter_patterns(repo / ".github" / "workflows" / "ci.yml")
    assert patterns == [
        "pnpm-lock.yaml",
        "apps/web/**",
        "packages/contracts/**",
        "!packages/contracts/py_models/**",
        "apps/api/**",
    ]


@pytest.mark.parametrize(
    "patterns",
    [["apps/web/**"], ["apps/**"]],
)
def test_a_directory_is_covered_by_its_own_or_an_ancestor_pattern(patterns: list[str]) -> None:
    assert uncovered_directories(["apps/web"], patterns, always_checked=[]) == []


def test_a_pattern_for_only_part_of_a_directory_does_not_cover_it() -> None:
    patterns = ["packages/contracts/figure/**", "!packages/contracts/**"]
    assert uncovered_directories(["packages/contracts"], patterns, always_checked=[]) == [
        "packages/contracts"
    ]


def test_a_directory_checked_on_every_change_does_not_need_a_pattern() -> None:
    assert uncovered_directories(["packages/eslint-config"], [], ["packages/eslint-config"]) == []


def test_a_pattern_for_a_path_that_does_not_exist_is_stale(repo: Path) -> None:
    patterns = ["apps/web/**", "apps/old/**", "!apps/gone/**", "CLAUDE.md", "**/uv.lock"]
    assert stale_patterns(patterns, repo) == ["apps/old/**", "CLAUDE.md"]


def test_main_passes_when_every_package_directory_is_covered(repo: Path) -> None:
    assert main([]) == 0


def test_main_reports_an_uncovered_package_directory(
    repo: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    _write(repo / "packages" / "ui" / "package.json", "{}")

    assert main([]) == 1

    out = capsys.readouterr().out
    assert "file=.github/workflows/ci.yml" in out
    assert "packages/ui" in out


def test_main_accepts_a_directory_that_is_checked_on_every_change(repo: Path) -> None:
    _write(repo / "packages" / "ui" / "package.json", "{}")
    assert main(["--always-checked", "packages/ui"]) == 0


def test_main_reports_an_always_checked_directory_that_is_not_a_package(
    repo: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    assert main(["--always-checked", "packages/notes"]) == 1
    assert "packages/notes" in capsys.readouterr().out


def test_main_reports_a_stale_pattern(repo: Path, capsys: pytest.CaptureFixture[str]) -> None:
    _write(
        repo / ".github" / "workflows" / "ci.yml",
        CI_YML.replace("'apps/api/**'", "'apps/api/**'\n              - 'apps/renamed/**'"),
    )

    assert main([]) == 1
    assert "apps/renamed/**" in capsys.readouterr().out
