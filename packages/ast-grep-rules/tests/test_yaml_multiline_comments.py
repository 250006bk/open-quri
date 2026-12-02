"""YAML の複数行コメントの検出のテスト"""

import pytest

from quri_ast_grep_rules.findings import LineRange
from quri_ast_grep_rules.yaml_multiline_comments import applies_to, find_multiline_comments


def test_2_行続くコメントを報告する():
    source = "# 1 行目\n# 2 行目\non: push\n"

    assert find_multiline_comments(source) == [LineRange(1, 2)]


def test_3_行続くコメントを_1_つの塊として報告する():
    source = (
        "jobs:\n  test:\n    # 1 行目\n    # 2 行目\n    # 3 行目\n    runs-on: ubuntu-latest\n"
    )

    assert find_multiline_comments(source) == [LineRange(3, 5)]


def test_空行で区切ったコメントは報告しない():
    source = "# 1 つ目\n\n# 2 つ目\non: push\n"

    assert find_multiline_comments(source) == []


def test_行末のコメントが続いても報告しない():
    source = "steps:\n  - uses: a@1234  # v1\n  - uses: b@5678  # v2\n"

    assert find_multiline_comments(source) == []


def test_ブロックスカラーの中の_シャープ_の行は報告しない():
    source = "run: |\n  # シェルの 1 行目\n  # シェルの 2 行目\n  echo ok\n"

    assert find_multiline_comments(source) == []


def test_引用符の中の_シャープ_は報告しない():
    source = "a: '# 1 行目'\nb: \"# 2 行目\"\n"

    assert find_multiline_comments(source) == []


def test_ツール向けの指示コメントは塊に数えない():
    source = "# yaml-language-server: $schema=https://example.com/schema.json\n# 説明\non: push\n"

    assert find_multiline_comments(source) == []


def test_ast_grep_の抑制コメントの次の行のコメントも数える():
    source = "# ast-grep-ignore\n# 1 行目\n# 2 行目\non: push\n"

    assert find_multiline_comments(source) == [LineRange(2, 3)]


@pytest.mark.parametrize("path", [".github/workflows/ci.yml", ".github/workflows/ci.yaml"])
def test_ワークフローのファイルを検査する(path):
    assert applies_to(path)


@pytest.mark.parametrize(
    "path",
    ["pnpm-workspace.yaml", "packages/ast-grep-rules/rules/a.yml", ".github/workflows/ci.py"],
)
def test_ワークフローでない_YAML_は検査しない(path):
    assert not applies_to(path)
