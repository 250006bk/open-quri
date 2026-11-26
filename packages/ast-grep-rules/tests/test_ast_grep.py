"""このパッケージの ast-grep のルールでの走査のテスト"""

import subprocess
from pathlib import Path

import pytest

from quri_ast_grep_rules import ast_grep
from quri_ast_grep_rules.findings import Finding, LineRange

MUTABLE_DATACLASS = "@dataclass\nclass Job:\n    status: str\n"


@pytest.fixture
def workdir(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    monkeypatch.chdir(tmp_path)
    return tmp_path


def _write(workdir: Path, path: str, content: str) -> None:
    target = workdir / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(content)


def test_違反を_1_始まりの行番号で返す(workdir):
    _write(workdir, "pkg/domain/job.py", "\n" + MUTABLE_DATACLASS)

    assert ast_grep.scan(["pkg/domain/job.py"]) == [
        Finding(
            path="pkg/domain/job.py",
            lines=LineRange(2, 2),
            rule_id="py-domain-dataclass-frozen",
            message=(
                "Make dataclasses in the domain layer immutable with frozen=True. "
                "State transitions return new instances."
            ),
        )
    ]


def test_パスが無ければ走査しない(workdir):
    _write(workdir, "pkg/domain/job.py", MUTABLE_DATACLASS)

    assert ast_grep.scan([]) == []


def test_オプションの形のパスをオプションと取り違えない(workdir):
    _write(workdir, "--off", MUTABLE_DATACLASS)
    _write(workdir, "pkg/domain/job.py", MUTABLE_DATACLASS)

    findings = ast_grep.scan(["--off", "pkg/domain/job.py"])

    assert [finding.path for finding in findings] == ["pkg/domain/job.py"]


def test_走査に失敗したら例外にする(workdir, monkeypatch):
    monkeypatch.setattr(ast_grep, "SGCONFIG", workdir / "missing-sgconfig.yml")
    _write(workdir, "pkg/domain/job.py", MUTABLE_DATACLASS)

    with pytest.raises(subprocess.CalledProcessError):
        ast_grep.scan(["pkg/domain/job.py"])
