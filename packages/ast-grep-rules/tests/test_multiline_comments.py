"""Python の複数行コメントの検出のテスト"""

from quri_ast_grep_rules.findings import LineRange
from quri_ast_grep_rules.multiline_comments import find_multiline_comments


def test_2_行続くコメントを報告する():
    source = "# 1 行目\n# 2 行目\nx = 1\n"

    assert find_multiline_comments(source) == [LineRange(1, 2)]


def test_3_行続くコメントを_1_つの塊として報告する():
    source = "# 1 行目\n# 2 行目\n# 3 行目\n"

    assert find_multiline_comments(source) == [LineRange(1, 3)]


def test_行末のコメントの次の行のコメントを同じ塊として報告する():
    source = "x = 1  # 行末\n# 次の行\n"

    assert find_multiline_comments(source) == [LineRange(1, 2)]


def test_関数の中で続くコメントを報告する():
    source = "def f():\n    # 1 行目\n    # 2 行目\n    return 1\n"

    assert find_multiline_comments(source) == [LineRange(2, 3)]


def test_1_行のコメントは報告しない():
    source = "# 1 行だけ\nx = 1\n"

    assert find_multiline_comments(source) == []


def test_空行で区切ったコメントは報告しない():
    source = "# 1 つ目\n\n# 2 つ目\n"

    assert find_multiline_comments(source) == []


def test_行末のコメントが続いても報告しない():
    source = "x = 1  # x の説明\ny = 2  # y の説明\n"

    assert find_multiline_comments(source) == []


def test_docstring_は報告しない():
    source = 'def f():\n    """1 行目\n\n    2 行目\n    """\n'

    assert find_multiline_comments(source) == []


def test_文字列の中の_シャープ_の行は報告しない():
    source = 'text = """\n# 1 行目\n# 2 行目\n"""\n'

    assert find_multiline_comments(source) == []


def test_ツール向けの指示コメントは塊に数えない():
    source = "# 説明\nimport os  # noqa: F401\n# type: ignore\n# pragma: no cover\n"

    assert find_multiline_comments(source) == []


def test_shebang_と_coding_宣言は塊に数えない():
    source = "#!/usr/bin/env python\n# -*- coding: utf-8 -*-\n# 説明\n"

    assert find_multiline_comments(source) == []
