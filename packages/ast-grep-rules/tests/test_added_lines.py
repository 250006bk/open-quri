"""git diff からの追加行の読み取りと、追加行に掛かる違反の絞り込みのテスト"""

from quri_ast_grep_rules.added_lines import on_added_lines, parse_added_lines
from quri_ast_grep_rules.findings import Finding, LineRange

DIFF = """\
diff --git a/src/a.py b/src/a.py
index 1111111..2222222 100644
--- a/src/a.py
+++ b/src/a.py
@@ -3,0 +4,2 @@ def f():
+    # 追加 1
+    # 追加 2
@@ -10 +12 @@ def g():
-    old
+    new
@@ -20,2 +21,0 @@ def h():
-    removed 1
-    removed 2
diff --git a/src/removed.py b/src/removed.py
deleted file mode 100644
index 3333333..0000000
--- a/src/removed.py
+++ /dev/null
@@ -1 +0,0 @@
-x = 1
diff --git a/src/new.py b/src/new.py
new file mode 100644
index 0000000..4444444
--- /dev/null
+++ b/src/new.py
@@ -0,0 +1,3 @@
+a = 1
+b = 2
+c = 3
"""


def test_追加した行の番号をファイルごとに読み取る():
    assert parse_added_lines(DIFF) == {
        "src/a.py": {4, 5, 12},
        "src/new.py": {1, 2, 3},
    }


def test_空の差分からは何も読み取らない():
    assert parse_added_lines("") == {}


def _finding(path: str, start: int, end: int) -> Finding:
    return Finding(path=path, lines=LineRange(start, end), rule_id="rule", message="message")


def test_追加した行に一部でも掛かる違反だけを残す():
    added = {"src/a.py": {4, 5}}
    overlapping = _finding("src/a.py", 3, 4)
    untouched = _finding("src/a.py", 1, 2)
    other_file = _finding("src/b.py", 4, 5)

    assert on_added_lines([overlapping, untouched, other_file], added) == [overlapping]


def test_ファイルの見出しに似た追加行をファイルの見出しと取り違えない():
    diff = """\
--- a/src/a.py
+++ b/src/a.py
@@ -0,0 +1,2 @@
+++ b/other.py
+x = 1
@@ -5,0 +8 @@
+y = 2
"""

    assert parse_added_lines(diff) == {"src/a.py": {1, 2, 8}}


def _diff_of(header: str) -> str:
    return f"--- a/x\n{header}\n@@ -0,0 +1 @@\n+x = 1\n"


def test_空白を含むパスの見出しの末尾のタブを除く():
    assert parse_added_lines(_diff_of("+++ b/with space.py\t")) == {"with space.py": {1}}


def test_引用符で囲んだパスのエスケープを戻す():
    header = '+++ "b/tab\\tname \\"q\\" back\\\\slash.py"'

    assert parse_added_lines(_diff_of(header)) == {'tab\tname "q" back\\slash.py': {1}}


def test_引用符で囲んだパスの8進数のエスケープを_UTF_8_として戻す():
    header = '+++ "b/\\343\\203\\216\\343\\203\\274\\343\\203\\210.py"'

    assert parse_added_lines(_diff_of(header)) == {"ノート.py": {1}}


def test_hunk_の中の文脈の行を追加行に数えない():
    diff = """\
--- a/src/a.py
+++ b/src/a.py
@@ -1,4 +1,4 @@
-a = 1
+a = 2
 # 既存 1
 # 既存 2
-b = 1
+b = 2
\\ No newline at end of file
"""

    assert parse_added_lines(diff) == {"src/a.py": {1, 4}}


def test_削除だけのファイルは追加行の一覧に含めない():
    diff = "--- a/src/a.py\n+++ b/src/a.py\n@@ -2 +1,0 @@\n-x = 1\n"

    assert parse_added_lines(diff) == {}
