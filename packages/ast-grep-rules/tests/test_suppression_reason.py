"""理由のない ast-grep の抑制コメントの検出のテスト"""

import pytest

from quri_ast_grep_rules.suppression_reason import RULE_ID, applies_to, check_file


def _reported_lines(tmp_path, name: str, source: str) -> list[int]:
    path = tmp_path / name
    path.write_text(source)
    findings = check_file(str(path))
    assert all(finding.rule_id == RULE_ID for finding in findings)
    return [finding.lines.start for finding in findings]


@pytest.mark.parametrize(
    ("name", "source"),
    [
        ("a.tsx", "const a = (\n  <button // ast-grep-ignore: tsx-raw-control\n  />\n)\n"),
        ("a.ts", "const a = 1\n// ast-grep-ignore\n"),
        ("a.html", "<main>\n<!-- ast-grep-ignore: html-raw-control -->\n</main>\n"),
        ("a.css", "main {}\n/* ast-grep-ignore: css-raw-color -- */\n"),
    ],
)
def test_理由のない抑制コメントを報告する(tmp_path, name, source):
    assert _reported_lines(tmp_path, name, source) == [2]


@pytest.mark.parametrize(
    ("name", "source"),
    [
        ("a.tsx", "const a = <button /* ast-grep-ignore: tsx-raw-control -- 一覧の行 */ />\n"),
        ("a.ts", "// ast-grep-ignore: ts-created-control -- 起動前の画面\n"),
        ("a.html", "<!-- ast-grep-ignore: html-raw-control -- 起動前の画面 -->\n"),
        ("a.css", "/* ast-grep-ignore: css-raw-color -- 起動前の画面 */\n"),
    ],
)
def test_理由のある抑制コメントは報告しない(tmp_path, name, source):
    assert _reported_lines(tmp_path, name, source) == []


def test_抑制として働かないコメントと文字列は報告しない(tmp_path):
    source = "// 説明 ast-grep-ignore\nconst a = '// ast-grep-ignore'\n"

    assert _reported_lines(tmp_path, "a.ts", source) == []


def test_画面のファイルだけを対象にする():
    assert [applies_to(f"a.{suffix}") for suffix in ("tsx", "ts", "html", "css", "py")] == [
        True,
        True,
        True,
        True,
        False,
    ]
