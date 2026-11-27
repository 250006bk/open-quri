"""GitHub Actions の annotation の書式のテスト"""

from quri_ast_grep_rules.annotations import format_annotation
from quri_ast_grep_rules.findings import Finding, LineRange


def test_annotation_の区切り文字と改行をエスケープする():
    finding = Finding(
        path="src/a,b:c.py",
        lines=LineRange(3, 4),
        rule_id="rule",
        message="100% 守る\n2 行目",
    )

    assert format_annotation(finding) == (
        "::error file=src/a%2Cb%3Ac.py,line=3,endLine=4,title=rule::100%25 守る%0A2 行目"
    )
