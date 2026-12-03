"""Marp の原稿をスライドごとに分け、つなぎ直す処理のテスト"""

from quri_desktop_backend.slides.deck_text import insert_bodies, join_slides, split_slides

FRONT = "---\nmarp: true\ntheme: meridian\n---\n"


def test_front_matterとスライドに分ける() -> None:
    front, slides = split_slides(f"{FRONT}\n## 一枚目\n\n---\n\n## 二枚目\n")

    assert front == FRONT
    assert [s.strip() for s in slides] == ["## 一枚目", "## 二枚目"]


def test_コードブロックの中の区切りの行ではスライドを分けない() -> None:
    markdown = f"{FRONT}\n## 一枚目\n\n```yaml\n---\nkey: 1\n```\n\n---\n\n## 二枚目\n"

    _, slides = split_slides(markdown)

    assert [s.strip() for s in slides] == ["## 一枚目\n\n```yaml\n---\nkey: 1\n```", "## 二枚目"]


def test_分けたものをつなぎ直すと_区切りの書き方も元のままの原稿になる() -> None:
    markdown = f"{FRONT}\n## 一枚目\n---\n<!-- _class: dense -->\n## 二枚目\n\n\n---\n\n## 三枚目\n"

    assert join_slides(*split_slides(markdown)) == markdown


def test_front_matterがなくても分けられる() -> None:
    front, slides = split_slides("## 一枚目\n\n---\n\n## 二枚目\n")

    assert front == ""
    assert [s.strip() for s in slides] == ["## 一枚目", "## 二枚目"]


def test_本文で終わるスライドの後ろに足しても_区切りが見出しの下線と読まれない() -> None:
    front, slides = split_slides(f"{FRONT}\n## 一枚目\n\n本文")

    joined = join_slides(front, insert_bodies(slides, 1, ["## 足した一枚"]))

    assert joined == f"{FRONT}\n## 一枚目\n\n本文\n\n---\n\n## 足した一枚\n\n"


def test_長いフェンスの中の短いフェンスと区切りでは_スライドを分けない() -> None:
    inner = "````markdown\n```\n---\n```\n````"
    markdown = f"{FRONT}\n## 一枚目\n\n{inner}\n\n---\n\n## 二枚目\n"

    _, slides = split_slides(markdown)

    assert [s.strip() for s in slides] == [f"## 一枚目\n\n{inner}", "## 二枚目"]


def test_チルダのフェンスはバッククォートでは閉じない() -> None:
    markdown = f"{FRONT}\n~~~\n```\n---\n~~~\n\n---\n\n## 二枚目\n"

    _, slides = split_slides(markdown)

    assert len(slides) == 2


def test_本文の直後の区切りの行は見出しの下線で_スライドを分けない() -> None:
    markdown = "## A\n\n本文\n---\n\n## B\n\n---\n\n## C\n"

    _, slides = split_slides(markdown)

    assert [s.strip() for s in slides] == ["## A\n\n本文\n---\n\n## B", "## C"]
    assert join_slides(*split_slides(markdown)) == markdown


def test_見出し_リスト_引用_コメントの直後の区切りの行ではスライドを分ける() -> None:
    for before in ["## A", "- 項目", "1. 番号", "> 引用", "<!-- _class: dense -->"]:
        _, slides = split_slides(f"{before}\n---\n次\n")

        assert len(slides) == 2, before


def test_表の直後の区切りの行ではスライドを分け_列の数がそろわない行は表とみなさない() -> None:
    assert len(split_slides("| a | b |\n|---|---|\n| 1 | 2 |\n---\n次\n")[1]) == 2
    assert len(split_slides("**太字**\n|---|---|\n---\n次\n")[1]) == 1


def test_数式ブロックの直後の区切りの行ではスライドを分ける() -> None:
    # レビューで見つかった原稿。Marp は 3 枚に描く
    _, slides = split_slides(f"{FRONT}\n## A\n\n$$\nx\n$$\n---\n## B\n\n---\n## C\n")

    assert [s.strip() for s in slides] == ["## A\n\n$$\nx\n$$", "## B", "## C"]


def test_数式ブロックは段落を切り_中の区切りの行ではスライドを分けない() -> None:
    assert len(split_slides("本文\n$$\nx\n$$\n---\n次\n")[1]) == 2
    assert len(split_slides("$$\nx\n---\ny\n$$\n\n次\n")[1]) == 1
    assert len(split_slides("$$x$$\n---\n次\n")[1]) == 2


def test_閉じない数式ブロックは原稿の最後まで続く() -> None:
    assert len(split_slides("## A\n\n$$\nx\n---\n## B\n")[1]) == 1


def test_リストの項目の中の数式ブロックの後でもスライドを分ける() -> None:
    assert len(split_slides("- a\n\n  $$\n  x\n  $$\n---\n## B\n")[1]) == 2


def test_本文やリストの直後のコメントは続きで_その後の区切りの行は見出しの下線() -> None:
    # 描画と同じ設定（html: false）では、コメントは段落を切らない
    assert len(split_slides("本文\n<!-- _class: dense -->\n---\n## B\n")[1]) == 1


def test_複数行のコメントの中の区切りの行ではスライドを分けない() -> None:
    assert len(split_slides("<!--\n---\n-->\n\n## A\n---\n## B\n")[1]) == 2
    assert len(split_slides("本文\n\n<!--\nc\n-->\n---\n## B\n")[1]) == 2
