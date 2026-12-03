"""Marp の原稿を front matter とスライドに分け、触っていない部分を元のまま保ってつなぎ直す"""

import re

_FRONT_MATTER = re.compile(r"\A---\n.*?\n---\n", re.DOTALL)
_FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})")
# 区切りは改行まで含めた「---」の行。分けたスライドは改行も含めて元の文字のまま持つ
_SEPARATOR = "---\n"
# 見出しの行の始まり。見出し・HTML のコメント・区切りの直後の「---」は、見出しの下線ではなく区切りになる
_HEADING = re.compile(r"#{1,6}(?:[ \t]|$)")
# リスト・引用の行の始まり。空行までの行は、段落の続きでも見出しの下線を持たない
_CONTAINER = re.compile(r"(?:[-*+]|\d{1,9}[.)])(?:[ \t]|$)|>")
_LIST_ITEM = re.compile(r"( {0,3})([-*+]|\d{1,9}[.)])([ \t]*)")
_DELIMITER_CELL = re.compile(r":?-+:?")


def _lines(text: str) -> list[str]:
    parts = text.split("\n")
    return [f"{part}\n" for part in parts[:-1]] + ([parts[-1]] if parts[-1] else [])


def _closes(line: str, fence: str) -> bool:
    # CommonMark と同じく、開いたフェンスと同じ文字で、同じ長さ以上の行だけが閉じる
    closer = re.fullmatch(r" {0,3}(`+|~+)[ \t]*\n?", line)
    return bool(closer) and closer.group(1)[0] == fence[0] and len(closer.group(1)) >= len(fence)


def _content(line: str) -> str | None:
    """行の中身（字下げ 3 文字までを除く）。4 文字以上の字下げなら None"""
    body = line.rstrip("\n")
    stripped = body.lstrip(" ")
    return stripped if len(body) - len(stripped) <= 3 and not stripped.startswith("\t") else None


def _is_block(content: str) -> bool:
    return (
        bool(_HEADING.match(content))
        or content.startswith("<!--")
        or content.rstrip(" \t") == "---"
    )


def _cells(line: str) -> list[str]:
    return line.strip().strip("|").split("|")


def _is_table_delimiter(line: str, header: str) -> bool:
    """表の見出しの下の行（|---|---|）で、見出しの行と列の数がそろうか"""
    cells = _cells(line)
    return (
        "|" in line
        and len(cells) == len(_cells(header))
        and all(_DELIMITER_CELL.fullmatch(cell.strip()) for cell in cells)
    )


def _list_indent(line: str) -> int | None:
    """リストの項目の行なら、項目の中身が始まる位置（続きの行に要る字下げ）"""
    item = _LIST_ITEM.match(line)
    if not item:
        return None
    spaces = len(item.group(3).expandtabs(4))
    return len(item.group(1)) + len(item.group(2)) + (spaces if 1 <= spaces <= 4 else 1)


def _starts_block(line: str, content: str) -> bool:
    return bool(_FENCE.match(line)) or _is_block(content) or bool(_CONTAINER.match(content))


def _indent(line: str) -> int:
    return len(line) - len(line.lstrip(" "))


def _closes_math(text: str) -> bool:
    # marp-core と同じく、末尾が「$$」の行で数式ブロックが閉じる（途中の空行では閉じない）
    return text.strip().endswith("$$")


class _BlockState:
    """行ごとに、段落の中か（直後の「---」が見出しの下線になるか）を追う。リスト・引用・表の中では段落にしない"""

    def __init__(self) -> None:
        self.fence: str | None = None
        # 複数行の HTML のコメントの中か（「-->」の行まで、区切りも含めてコメント）
        self.comment = False
        # 数式ブロック（$$）の中か。閉じないまま続く数式は、区切りも含めて原稿の最後まで続く
        self.math = False
        # 数式ブロックを開いたリストの項目の中身の位置（それより浅い行で数式が終わる）。引用の中の数式は描画と合わせていない
        self._math_indent = 0
        self.paragraph = False
        # リスト・引用の中か。空行までの行は、段落の続きでも見出しの下線を持たない
        self.container = False
        self._table = False
        self._previous = ""
        # 空行の前のリストの項目の、中身が始まる位置（その位置まで字下げした行は、空行の後でも項目の続き）
        self._list_indent: int | None = None
        self._list_after_blank = False

    def takes_separator(self, line: str) -> bool:
        return (
            self.fence is None
            and not self.math
            and not self.comment
            and line == _SEPARATOR
            and not self.paragraph
        )

    def separate(self) -> None:
        self.container = self._table = self._list_after_blank = False
        self._list_indent = None

    def feed(self, line: str) -> None:
        if self.fence is not None:
            if _closes(line, self.fence):
                self.fence = None
            return
        if self.math:
            self._feed_math(line)
            return
        if self.comment:
            self.comment = "-->" not in line
            return
        self._classify(line)
        self._previous = line

    def _feed_math(self, line: str) -> None:
        """数式ブロックの中の行（閉じる行も含む）を読む"""
        if line.strip() and _indent(line) < self._math_indent:
            # marp-core は、閉じないまま項目が終わった数式の次の行も、数式の中として読み飛ばす。項目は、その次の行が字下げされていれば続く
            self.math = self.paragraph = self._table = False
            return
        if _closes_math(line):
            self.math = False

    def _open_math(self, rest: str, *, indent: int = 0) -> None:
        """「$$」の後の文字（rest）が「$$」で終われば、その行で閉じる。indent は数式を開いたリストの項目の中身の位置"""
        self.paragraph = self._table = False
        self.math = not _closes_math(rest)
        self._math_indent = indent

    def _end_blocks(self) -> None:
        self.paragraph = self.container = self._table = False
        self._list_indent = None

    def _classify(self, line: str) -> None:
        if not line.strip():
            self._list_after_blank = self._list_indent is not None
            self.paragraph = self.container = self._table = False
            return
        if self._list_after_blank:
            self._list_after_blank = False
            if _indent(line) >= (self._list_indent or 0):
                self.container = True  # 空行の後も、項目の中身の位置まで字下げした行は項目の続き
                if line[self._list_indent or 0 :].startswith("$$"):
                    self._open_math(
                        line[(self._list_indent or 0) + 2 :], indent=self._list_indent or 0
                    )
                return
            self._list_indent = None
        if self._table:
            content = _content(line)
            if content is not None and not _starts_block(line, content):
                return  # 表の行（「|」がなくても、空行かほかの塊が始まるまで続く）
            self._table = False
        self._classify_block(line)

    def _classify_block(self, line: str) -> None:
        content = _content(line)
        if content is None:
            # 段落の外の字下げはコードブロック。段落の中なら段落の続きだが、「$$」で始まれば数式が段落を切る
            if self.paragraph and line.lstrip(" ").startswith("$$"):
                self._open_math(line.lstrip(" ")[2:])
            return
        if opener := _FENCE.match(line):
            self._end_blocks()
            self.fence = opener.group(1)
        elif content.startswith("$$"):
            in_item = (
                self._list_indent is not None
                and self.container
                and _indent(line) >= self._list_indent
            )
            if not in_item:
                self.container, self._list_indent = (
                    False,
                    None,
                )  # 項目の中身より浅い「$$」は、リストを終えて外で数式を開く
            self._open_math(content[2:], indent=self._list_indent or 0)
        elif content.startswith("<!--") and (self.paragraph or self.container):
            return  # 描画と同じ設定（html: false）では、段落・リスト・引用の直後のコメントはその続き
        elif _is_block(content):
            self._end_blocks()
            self.comment = content.startswith("<!--") and "-->" not in content[4:]
        elif _CONTAINER.match(content):
            self.paragraph, self.container = False, True
            self._list_indent = _list_indent(line)
            if self._list_indent is not None and line[self._list_indent :].startswith("$$"):
                self._open_math(line[self._list_indent + 2 :], indent=self._list_indent)
        elif self.paragraph and _is_table_delimiter(line, self._previous):
            self._end_blocks()
            self._table = True
        else:
            self.paragraph = not self.container


def split_slides(markdown: str) -> tuple[str, list[str]]:
    match = _FRONT_MATTER.match(markdown)
    front = match.group(0) if match else ""
    slides = [""]
    # Marp と同じく、段落の直後の「---」は見出しの下線で、スライドを分けない
    state = _BlockState()
    for line in _lines(markdown[len(front) :]):
        if state.takes_separator(line):
            slides.append("")
            state.separate()
            continue
        slides[-1] += line
        state.feed(line)
    return front, slides


def join_slides(front: str, slides: list[str]) -> str:
    return front + _SEPARATOR.join(slides)


def as_slide(body: str) -> str:
    """新しく足すスライドの本文を、分けたスライドと同じ形（前後に空行）にする"""
    return f"\n{body.strip(chr(10))}\n\n"


def insert_bodies(slides: list[str], after: int, bodies: list[str]) -> list[str]:
    """after 枚目の後ろにスライドを足す。前のスライドの直後の区切りが見出しの下線と読まれないよう、空行を置く"""
    result = list(slides)
    if after > 0 and not result[after - 1].endswith("\n\n"):
        result[after - 1] += "\n" if result[after - 1].endswith("\n") else "\n\n"
    result[after:after] = [as_slide(body) for body in bodies]
    return result
