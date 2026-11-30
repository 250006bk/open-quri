"""チャットの AI がスライドを読み書きする道具（コードを直す Read・Edit・Write にならう）と、その使い方の指示"""

import asyncio
import hashlib
import json
import os
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

from pydantic_ai import RunContext

from quri_desktop_backend.slide_decks import SlideDeck, SlideDeckRepository
from quri_desktop_backend.slides.deck_text import insert_bodies, join_slides, split_slides

# 原稿をメインプロセスに描いて測ってもらう（SlideCheckBridge.check）
Check = Callable[[str], Awaitable[dict[str, Any]]]

# 道具の動きを画面に出すもの（learning-app が結果からスライドを開く）。読むだけの道具は出さない
VISIBLE_SLIDE_TOOLS = (
    "write_slides",
    "rewrite_slides",
    "edit_slides",
    "insert_slides",
    "delete_slides",
    "restore_slide_checkpoint",
)

SLIDES_INSTRUCTIONS = """\
# スライドを作るとき

学ぶ人に頼まれたら、学ぶ人のためのスライドを作り、学ぶ人と話しながら直していける。

1. まだ分からなければ、作る前に 2〜3 問だけ聞く: 前提知識（どこまで説明を省いてよいか）と、学んだことを何に使いたいか（例えの題材にする）。分かっていることは聞かない。
2. 身につけることと章立て（3〜4 章）を短く示し、この構成でよいかを確かめる。学ぶ人が構成を任せると言ったら、確かめずに作る。
3. 確かめられたら read_slide_guide で書き方を読み、原稿全体を書いて write_slides で作る。
4. 直すときは、read_slides で今の原稿を読んでから直す。スライドの番号は 1 から数える（表紙が 1 枚目）。
   - 一部を直す: edit_slides（原稿の中の文字列を置き換える。old_string は 1 か所に決まるだけ書く）
   - スライドを足す・消す: insert_slides・delete_slides
   - 構成から変える: rewrite_slides で全体を書き直す
   直す道具には、読んだときの content_hash（read_slides の先頭にある）を base_hash に渡す。道具の結果の content_hash が、次に直すときの base_hash になる。直す道具を同時に呼ばず、1 つずつ結果を見てから次を呼ぶ。
5. 道具の結果は次の会話に残らないので、deck_id が分からなければ list_slides で探す（学ぶ人に ID を聞かない）。前の状態に戻して（元に戻して）と言われたら restore_slide_checkpoint を呼ぶ。
6. 結果に problems があれば、そのスライドを直す。2 回直しても残るときは、直しきれなかったことを学ぶ人に伝える。

スライドの中身はスライドの欄に出るので、回答に原稿を貼らない。
"""

_GUIDE = Path(__file__).parent / "guide.md"
# 図の形式は公開の契約（packages/contracts/figure）をそのまま渡す。配布用のアプリでは同梱した場所を環境変数で受け取る
_FIGURE_CONTRACT = Path(
    os.environ.get("QURI_DESKTOP_FIGURE_CONTRACT_DIR")
    or Path(__file__).resolve().parents[6] / "packages" / "contracts" / "figure"
)
_NOT_FOUND = (
    "変更していません: そのスライドは見つかりません。list_slides で deck_id を確かめてください。"
)


def _figure_schema_text() -> str:
    files = [
        _FIGURE_CONTRACT / "quri-figure.json",
        *sorted((_FIGURE_CONTRACT / "schemas").glob("*.json")),
    ]
    body = "\n\n".join(
        f'<schema file="{path.relative_to(_FIGURE_CONTRACT)}">\n{path.read_text()}\n</schema>'
        for path in files
    )
    return f"\n\n# 図の形式（JSON Schema）\n\n{body}\n"


def _problems(report: dict[str, Any]) -> list[str]:
    problems = [f"スライド {n}: 枠からはみ出している" for n in report.get("overflowing", [])]
    problems += [
        f"スライド {n}: 図が形式に合わず、描かれなかった" for n in report.get("invalidFigures", [])
    ]
    problems += [
        f"スライド {item['slide']}: 図の作りが不自然（{item['issue']}）"
        for item in report.get("figureIssues", [])
    ]
    return problems


def _lf(text: str) -> str:
    """AI から受け取った文字の改行を LF にそろえる（区切りやフェンスを、保存した原稿と同じ規則で読めるように）"""
    return text.replace("\r\n", "\n")


def _content_hash(markdown: str) -> str:
    return hashlib.sha256(markdown.encode()).hexdigest()[:12]


def _stale(deck: SlideDeck, base_hash: str) -> str | None:
    if base_hash == _content_hash(deck.markdown):
        return None
    return (
        "変更していません: 読んだ後に原稿が変わっています（同時に別の直しをした、学ぶ人が前のチェックポイントに戻したなど）。"
        "read_slides で読み直してから直してください。"
    )


def _result(deck_id: str, title: str, checkpoint: int, markdown: str, problems: list[str]) -> str:
    return json.dumps(
        {
            "deck_id": deck_id,
            "title": title,
            "checkpoint": checkpoint,
            "content_hash": _content_hash(markdown),
            "slides": len(split_slides(markdown)[1]),
            "problems": problems,
        },
        ensure_ascii=False,
    )


class _Refused(Exception):
    """変更せずに断る（理由は AI に返す）"""


class SlideTools:
    def __init__(self, *, repo: SlideDeckRepository, check: Check) -> None:
        self._repo = repo
        self._check = check
        self._locks: dict[str, asyncio.Lock] = {}

    async def _change(
        self,
        ctx: RunContext[Any],
        deck_id: str,
        base_hash: str | None,
        transform: Callable[[str], str],
    ) -> str:
        # 読む・確かめる・直す・測る・保存するまでを教材ごとに 1 つずつ行い、同時に呼ばれた直しが互いを消さないようにする
        async with self._locks.setdefault(deck_id, asyncio.Lock()):
            deck = self._repo.get(deck_id)
            if deck is None:
                return _NOT_FOUND
            if base_hash is not None and (stale := _stale(deck, base_hash)):
                return stale
            try:
                markdown = transform(deck.markdown)
            except _Refused as refused:
                return str(refused)
            return await self._save(ctx, deck, markdown)

    async def _measure(self, markdown: str) -> list[str] | str:
        """メインプロセスで描いて測った問題。測れなかったときは、変更せずに断る文"""
        try:
            return _problems(await self._check(markdown))
        # メインプロセスが測れなかった・時間切れ（SlideCheckBridge）
        except (RuntimeError, TimeoutError) as error:
            return f"変更していません: スライドを描いて測れませんでした（{error}）。少し待ってから、もう一度呼んでください。"

    async def _save(self, ctx: RunContext[Any], deck: SlideDeck, markdown: str) -> str:
        problems = await self._measure(markdown)
        if isinstance(problems, str):
            return problems
        checkpoint = self._repo.add_checkpoint(deck.id, markdown=markdown, run_id=ctx.run_id)
        return _result(deck.id, deck.title, checkpoint, markdown, problems)

    def read_slide_guide(self) -> str:
        """スライドの原稿（Marp の Markdown）の書き方と、図の形式を読む。原稿を書く前に読む。"""
        return _GUIDE.read_text() + _figure_schema_text()

    def list_slides(self) -> str:
        """これまでに作ったスライドを、新しく作った・直した順に返す（ID・題・最新のチェックポイント・枚数）。"""
        decks = [self._repo.get(summary.id) for summary in self._repo.recent()]
        return json.dumps(
            [
                {
                    "deck_id": d.id,
                    "title": d.title,
                    "checkpoint": d.current_checkpoint,
                    "slides": len(split_slides(d.markdown)[1]),
                }
                for d in decks
                if d is not None
            ],
            ensure_ascii=False,
        )

    def read_slides(self, deck_id: str, start: int = 1, end: int | None = None) -> str:
        """スライドの最新のチェックポイントの原稿を、[スライド n] の番号を付けて読む。先頭に、直すときに渡す content_hash がある。

        Args:
            deck_id: スライドの ID
            start: 読み始めるスライドの番号（1 から）
            end: 読み終えるスライドの番号（含む。省くと最後まで）
        """
        deck = self._repo.get(deck_id)
        if deck is None:
            return _NOT_FOUND
        front, slides = split_slides(deck.markdown)
        last = len(slides) if end is None else min(end, len(slides))
        content_hash = _content_hash(deck.markdown)
        parts = [
            f"「{deck.title}」 チェックポイント {deck.current_checkpoint}（全 {len(slides)} 枚、content_hash {content_hash}）"
        ]
        if start <= 1:
            parts.append(f"[front matter]\n{front.strip()}")
        parts += [
            f"[スライド {n}]\n{slides[n - 1].strip(chr(10))}"
            for n in range(max(start, 1), last + 1)
        ]
        return "\n\n".join(parts)

    async def write_slides(self, ctx: RunContext[Any], title: str, markdown: str) -> str:
        """新しいスライドを作る。描いて測ってから、最初のチェックポイントとして保存する。

        Args:
            title: スライドの題
            markdown: 原稿全体（front matter から最後のスライドまで）
        """
        markdown = _lf(markdown)
        problems = await self._measure(markdown)
        if isinstance(problems, str):
            return problems
        deck_id = self._repo.create(title=title, markdown=markdown, run_id=ctx.run_id)
        return _result(deck_id, title, 1, markdown, problems)

    async def rewrite_slides(
        self, ctx: RunContext[Any], deck_id: str, base_hash: str, markdown: str
    ) -> str:
        """スライドを丸ごと書き直す（構成から変えるとき）。

        Args:
            deck_id: スライドの ID
            base_hash: 読んだときの content_hash
            markdown: 書き直した原稿全体（front matter から最後のスライドまで）
        """
        return await self._change(ctx, deck_id, base_hash, lambda _: _lf(markdown))

    async def edit_slides(
        self,
        ctx: RunContext[Any],
        deck_id: str,
        base_hash: str,
        old_string: str,
        new_string: str,
        replace_all: bool = False,
    ) -> str:
        """原稿の中の文字列をそのまま置き換える。old_string が見つからないか、2 か所以上にあって
        replace_all でないときは変更しない。

        Args:
            deck_id: スライドの ID
            base_hash: 読んだときの content_hash
            old_string: 置き換える文字列（原稿のとおりに。[スライド n] の印は含めない）
            new_string: 置き換えた後の文字列
            replace_all: すべての箇所を置き換えるか
        """

        old_string, new_string = _lf(old_string), _lf(new_string)

        def replace(markdown: str) -> str:
            count = markdown.count(old_string) if old_string else 0
            if count == 0:
                raise _Refused(
                    "変更していません: old_string が原稿に見つかりません。read_slides で原稿を確かめてください。"
                )
            if count > 1 and not replace_all:
                raise _Refused(
                    f"変更していません: old_string が {count} か所にあります。前後を含めて 1 か所に決まるようにするか、"
                    "replace_all を true にしてください。"
                )
            return markdown.replace(old_string, new_string, -1 if replace_all else 1)

        return await self._change(ctx, deck_id, base_hash, replace)

    async def insert_slides(
        self, ctx: RunContext[Any], deck_id: str, base_hash: str, after: int, markdown: str
    ) -> str:
        """スライドを挿入する。

        Args:
            deck_id: スライドの ID
            base_hash: 読んだときの content_hash
            after: この番号のスライドの後ろに入れる（0 なら先頭）
            markdown: 入れるスライドの本文。2 枚以上なら --- の行で区切る
        """

        def insert(current: str) -> str:
            front, slides = split_slides(current)
            if not 0 <= after <= len(slides):
                raise _Refused(f"変更していません: after は 0〜{len(slides)} で指定してください。")
            return join_slides(front, insert_bodies(slides, after, split_slides(_lf(markdown))[1]))

        return await self._change(ctx, deck_id, base_hash, insert)

    async def delete_slides(
        self,
        ctx: RunContext[Any],
        deck_id: str,
        base_hash: str,
        start: int,
        end: int | None = None,
    ) -> str:
        """スライドを削除する。

        Args:
            deck_id: スライドの ID
            base_hash: 読んだときの content_hash
            start: 消す最初のスライドの番号（1 から）
            end: 消す最後のスライドの番号（含む。省くと start の 1 枚だけ）
        """

        def delete(current: str) -> str:
            front, slides = split_slides(current)
            last = start if end is None else end
            if not 1 <= start <= last <= len(slides) or last - start + 1 == len(slides):
                raise _Refused(
                    f"変更していません: 1〜{len(slides)} の範囲で、すべては消さないように指定してください。"
                )
            del slides[start - 1 : last]
            return join_slides(front, slides)

        return await self._change(ctx, deck_id, base_hash, delete)

    async def restore_slide_checkpoint(
        self, ctx: RunContext[Any], deck_id: str, checkpoint: int
    ) -> str:
        """前のチェックポイントの原稿を、新しいチェックポイントとして保存し直す（チェックポイントの履歴は消さない）。

        Args:
            deck_id: スライドの ID
            checkpoint: 戻したいチェックポイントの番号
        """
        deck = self._repo.get(deck_id)
        if deck is None:
            return _NOT_FOUND
        markdown = self._repo.get_checkpoint(deck_id, checkpoint)
        if markdown is None:
            return (
                f"変更していません: チェックポイント {checkpoint} はありません。"
                f"今は 1〜{deck.current_checkpoint} です。"
            )
        return await self._change(ctx, deck_id, None, lambda _: markdown)


def slide_tools(
    *, repo: SlideDeckRepository, check: Check
) -> list[Callable[..., Awaitable[str] | str]]:
    tools = SlideTools(repo=repo, check=check)
    return [
        tools.read_slide_guide,
        tools.list_slides,
        tools.read_slides,
        tools.write_slides,
        tools.rewrite_slides,
        tools.edit_slides,
        tools.insert_slides,
        tools.delete_slides,
        tools.restore_slide_checkpoint,
    ]
