"""コメントの塊の数え方のテスト"""

from quri_ast_grep_rules.comment_blocks import Comment, find_multiline_blocks
from quri_ast_grep_rules.findings import LineRange


def test_改行_1_つで続くコメントを_1_つの塊として報告する():
    source = "# 1\n# 2\n# 3\n"
    comments = [Comment(1, 0, "# 1"), Comment(2, 0, "# 2"), Comment(3, 0, "# 3")]

    assert find_multiline_blocks(source, comments) == [LineRange(1, 3)]


def test_字下げしたコメントも行の始まりとして続ける():
    source = "a:\n  # 1\n  # 2\n"
    comments = [Comment(2, 2, "# 1"), Comment(3, 2, "# 2")]

    assert find_multiline_blocks(source, comments) == [LineRange(2, 3)]


def test_行末のコメントの次の行のコメントを同じ塊として報告する():
    source = "x  # 行末\n# 次の行\n"
    comments = [Comment(1, 3, "# 行末"), Comment(2, 0, "# 次の行")]

    assert find_multiline_blocks(source, comments) == [LineRange(1, 2)]


def test_1_行のコメントは報告しない():
    source = "# 1\nx\n"

    assert find_multiline_blocks(source, [Comment(1, 0, "# 1")]) == []


def test_行が空いたコメントは別の塊にする():
    source = "# 1\n\n# 2\n"
    comments = [Comment(1, 0, "# 1"), Comment(3, 0, "# 2")]

    assert find_multiline_blocks(source, comments) == []


def test_行末のコメントが続いても塊にしない():
    source = "x  # 1\ny  # 2\n"
    comments = [Comment(1, 3, "# 1"), Comment(2, 3, "# 2")]

    assert find_multiline_blocks(source, comments) == []


def test_渡さなかったコメントの行で塊が切れる():
    source = "# 1\n# 除いた指示\n# 3\n"
    comments = [Comment(1, 0, "# 1"), Comment(3, 0, "# 3")]

    assert find_multiline_blocks(source, comments) == []
