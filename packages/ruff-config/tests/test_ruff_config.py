"""共通設定で有効にしたルールが、新しい違反を落とすことを確かめる"""

import json
import subprocess
from pathlib import Path

import pytest
from ruff.__main__ import find_ruff_bin

CONFIG = Path(__file__).resolve().parent.parent / "ruff.toml"


def _violations(project: Path) -> list[str]:
    result = subprocess.run(
        [find_ruff_bin(), "check", "--config", str(CONFIG), "--output-format", "json", "."],
        cwd=project,
        capture_output=True,
        text=True,
        check=False,
    )
    return sorted(violation["code"] for violation in json.loads(result.stdout))


def _project(tmp_path: Path, source: str) -> Path:
    (tmp_path / "module.py").write_text(source)
    return tmp_path


@pytest.mark.parametrize(
    ("source", "code"),
    [
        ('class Empty:\n    """説明"""\n\n    pass\n', "PIE790"),
        ("def handler(event: str) -> None:\n    return None\n", "ARG001"),
        (
            "def run(values: list[int]) -> list[int]:\n    return sorted(values, key=lambda v: abs(v))\n",
            "PLW0108",
        ),
    ],
)
def test_有効にしたルールが新しい違反を落とす(tmp_path: Path, source: str, code: str) -> None:
    assert _violations(_project(tmp_path, source)) == [code]


def test_init_py_のないディレクトリのファイルを落とす(tmp_path: Path) -> None:
    # プロジェクト直下のファイルは INP001 の対象外なので、1 段下に置く
    (tmp_path / "scripts").mkdir()
    (tmp_path / "scripts" / "module.py").write_text("VALUE = 1\n")

    assert _violations(tmp_path) == ["INP001"]


def test_違反のないコードを通す(tmp_path: Path) -> None:
    assert (
        _violations(_project(tmp_path, "def double(value: int) -> int:\n    return value * 2\n"))
        == []
    )
