"""check-ast-grep-rules の結合テスト。一時的な git リポジトリで、base から追加した行の違反だけを報告することを確かめる"""

import subprocess
from pathlib import Path

import pytest

from quri_ast_grep_rules.cli import main

MULTILINE_COMMENT = "# 1 行目\n# 2 行目\n"
MUTABLE_DATACLASS = (
    "from dataclasses import dataclass\n\n\n@dataclass\nclass Job:\n    status: str\n"
)


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-C", str(repo), *args], check=True, capture_output=True, text=True
    ).stdout.strip()


def _commit(repo: Path, files: dict[str, str]) -> str:
    for path, content in files.items():
        target = repo / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(content)
    _git(repo, "add", "--all")
    _git(repo, "commit", "--quiet", "--message", "change")
    return _git(repo, "rev-parse", "HEAD")


@pytest.fixture
def repo(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    _git(tmp_path, "init", "--quiet")
    _git(tmp_path, "config", "user.name", "test")
    _git(tmp_path, "config", "user.email", "test@example.com")
    _git(tmp_path, "config", "commit.gpgsign", "false")
    monkeypatch.chdir(tmp_path)
    return tmp_path


def test_追加した複数行コメントを報告して失敗する(repo, capsys):
    base = _commit(repo, {"src/a.py": "x = 1\n"})
    _commit(repo, {"src/a.py": "x = 1\n" + MULTILINE_COMMENT})

    assert main([base]) == 1
    assert capsys.readouterr().out.splitlines() == [
        "::error file=src/a.py,line=2,endLine=3,title=py-multiline-comment::"
        "Keep each comment block to one line. "
        "Express anything longer through names, types, tests, or the PR description."
    ]


def test_ワークフローに追加した複数行コメントを報告して失敗する(repo, capsys):
    base = _commit(repo, {".github/workflows/ci.yml": "on: push\n"})
    _commit(repo, {".github/workflows/ci.yml": "on: push\n" + MULTILINE_COMMENT})

    assert main([base]) == 1
    assert capsys.readouterr().out.splitlines() == [
        "::error file=.github/workflows/ci.yml,line=2,endLine=3,title=yaml-multiline-comment::"
        "Keep each comment block to one line. "
        "Express anything longer through names, types, tests, or the PR description."
    ]


def test_ワークフローの抑制コメントの次の行に追加した複数行コメントを報告する(repo, capsys):
    base = _commit(repo, {".github/workflows/ci.yml": "# ast-grep-ignore\non: push\n"})
    _commit(
        repo, {".github/workflows/ci.yml": "# ast-grep-ignore\n" + MULTILINE_COMMENT + "on: push\n"}
    )

    assert main([base]) == 1
    assert "file=.github/workflows/ci.yml,line=2,endLine=3," in capsys.readouterr().out


def test_ワークフローでない_YAML_の複数行コメントは報告しない(repo, capsys):
    base = _commit(repo, {"config.yml": "a: 1\n"})
    _commit(repo, {"config.yml": "a: 1\n" + MULTILINE_COMMENT})

    assert main([base]) == 0
    assert capsys.readouterr().out == ""


@pytest.mark.parametrize("path", ["with space.py", "tab\tname.py", 'quo"te.py', "ノート.py"])
def test_特殊な文字を含むパスでも追加した違反を報告する(repo, capsys, path):
    base = _commit(repo, {"README.md": "x\n"})
    _commit(repo, {path: MULTILINE_COMMENT})

    assert main([base]) == 1
    assert "title=py-multiline-comment::" in capsys.readouterr().out


@pytest.mark.parametrize("config", ["diff.mnemonicPrefix", "diff.noprefix"])
def test_利用者の見出しの設定に依らず追加した違反のパスを読み取る(repo, capsys, config):
    base = _commit(repo, {"README.md": "x\n"})
    _commit(repo, {"b/a.py": MULTILINE_COMMENT})
    _git(repo, "config", config, "true")

    assert main([base]) == 1
    assert "file=b/a.py," in capsys.readouterr().out


def test_hunk_をつなげる設定でも間の既存の違反を報告しない(repo, capsys):
    base = _commit(repo, {"src/a.py": "a = 1\n" + MULTILINE_COMMENT + "b = 1\n"})
    _commit(repo, {"src/a.py": "a = 2\n" + MULTILINE_COMMENT + "b = 2\n"})
    _git(repo, "config", "diff.interHunkContext", "5")

    assert main([base]) == 0
    assert capsys.readouterr().out == ""


def test_textconv_の設定があっても元のファイルの行番号で比べる(repo, capsys):
    _commit(repo, {".gitattributes": "*.py diff=shifted\n"})
    base = _commit(repo, {"src/a.py": MULTILINE_COMMENT})
    _commit(repo, {"src/a.py": MULTILINE_COMMENT + "x = 1\n"})
    _git(repo, "config", "diff.shifted.textconv", "sed 1d")

    assert main([base]) == 0
    assert capsys.readouterr().out == ""


def test_rename_を無効にする設定でも動かしたファイルの既存の違反を報告しない(repo, capsys):
    base = _commit(repo, {"src/a.py": MULTILINE_COMMENT + "x = 1\n"})
    _git(repo, "mv", "src/a.py", "src/b.py")
    _commit(repo, {})
    _git(repo, "config", "diff.renames", "false")

    assert main([base]) == 0
    assert capsys.readouterr().out == ""


def test_ast_grep_のルールの違反を追加すると報告して失敗する(repo, capsys):
    base = _commit(repo, {"README.md": "x\n"})
    _commit(repo, {"pkg/domain/job.py": MUTABLE_DATACLASS})

    assert main([base]) == 1
    output = capsys.readouterr().out
    assert "file=pkg/domain/job.py,line=4,endLine=4,title=py-domain-dataclass-frozen::" in output


def test_パスを渡すとその中の追加した違反だけを報告する(repo, capsys):
    base = _commit(repo, {"README.md": "x\n"})
    _commit(repo, {"src/a.py": MULTILINE_COMMENT, "pkg/domain/job.py": MUTABLE_DATACLASS})

    assert main([base, "pkg"]) == 1
    output = capsys.readouterr().out
    assert "title=py-domain-dataclass-frozen::" in output
    assert "py-multiline-comment" not in output


def test_schema_hcl_に追加した規約違反を報告して既存のテーブルの編集は報告しない(repo, capsys):
    legacy = 'table "messages" {\n  column "id" {\n    type = bigint\n  }\n}\n'
    base = _commit(repo, {"schema/schema.hcl": legacy})
    added = (
        'table "papers" {\n  column "source" {\n    type = text\n  }\n'
        "  check \"papers_source_check\" {\n    expr = \"source IN ('a', 'b')\"\n  }\n}\n"
    )
    _commit(repo, {"schema/schema.hcl": legacy.replace("bigint", "text") + added})

    assert main([base, "schema/schema.hcl"]) == 1
    # 同じファイルの中の違反の順番は ast-grep のルールの順番に依るので、順番は問わない
    assert sorted(capsys.readouterr().out.splitlines()) == sorted(
        [
            "::error file=schema/schema.hcl,line=6,endLine=6,title=hcl-schema-table-created-at::"
            "Add a created_at column (timestamptz, default now()) to every table in the Atlas schema.",
            "::error file=schema/schema.hcl,line=11,endLine=11,title=hcl-schema-no-check-in::"
            "Use a PostgreSQL enum for a fixed set of values instead of a CHECK constraint with IN or ANY.",
        ]
    )


def test_既存の行の違反は報告しない(repo, capsys):
    base = _commit(repo, {"src/a.py": MULTILINE_COMMENT, "pkg/domain/job.py": MUTABLE_DATACLASS})
    _commit(
        repo,
        {"src/a.py": MULTILINE_COMMENT + "y = 2\n", "pkg/domain/job.py": MUTABLE_DATACLASS + "\n"},
    )

    assert main([base]) == 0
    assert capsys.readouterr().out == ""


def test_既存の塊に追加したコメントの行は報告する(repo, capsys):
    base = _commit(repo, {"src/a.py": MULTILINE_COMMENT})
    _commit(repo, {"src/a.py": MULTILINE_COMMENT + "# 3 行目\n"})

    assert main([base]) == 1
    assert "file=src/a.py,line=1,endLine=3," in capsys.readouterr().out


def test_1_行のコメントと_docstring_の追加は報告しない(repo, capsys):
    base = _commit(repo, {"src/a.py": "x = 1\n"})
    _commit(
        repo, {"src/a.py": 'x = 1  # 1 行\n\n\ndef f():\n    """1 行目\n\n    2 行目\n    """\n'}
    )

    assert main([base]) == 0
    assert capsys.readouterr().out == ""


def test_分岐の後に_base_の側で消した違反を追加として数えない(repo, capsys):
    _commit(repo, {"src/a.py": MULTILINE_COMMENT})
    _git(repo, "switch", "--quiet", "--create", "feature")
    _commit(repo, {"src/b.py": "y = 1\n"})
    _git(repo, "switch", "--quiet", "-")
    newer_base = _commit(repo, {"src/a.py": "x = 1\n"})
    _git(repo, "switch", "--quiet", "feature")

    assert main([newer_base]) == 0
    assert capsys.readouterr().out == ""


def test_オプションの形の_base_は_git_に渡さずに拒む(repo, tmp_path):
    _commit(repo, {"src/a.py": "x = 1\n"})
    output = tmp_path / "injected"

    assert main(["--", f"--output={output}"]) == 2
    assert not output.exists()


def test_画面に足した独自のボタンだけを報告し_既存のボタンの属性の編集は通す(repo, capsys):
    path = "apps/web/src/Page.tsx"
    before = "export const a = (\n  <button\n    type='button'\n  />\n)\n"
    base = _commit(repo, {path: before})
    edited = _commit(repo, {path: before.replace("'button'", "'submit'")})

    assert main([base]) == 0

    _commit(repo, {path: before + "export const b = <button />\n"})

    assert main([edited]) == 1
    assert "line=6,endLine=6,title=tsx-raw-control" in capsys.readouterr().out


def test_理由のない抑制コメントを足したら失敗する(repo, capsys):
    path = "apps/web/src/Page.tsx"
    base = _commit(repo, {path: "export const a = 1\n"})
    _commit(repo, {path: "export const a = <button /* ast-grep-ignore: tsx-raw-control */ />\n"})

    assert main([base]) == 1
    assert "title=ui-suppression-reason" in capsys.readouterr().out
