"""チャットの AI がスライドを読み書きする道具（コードを直す Read・Edit・Write にならう）と、その使い方の指示"""

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

from pydantic_ai import RunContext

from quri_desktop_backend.artifacts import SLIDES, Artifact, ArtifactRepository
from quri_desktop_backend.slides.deck_text import insert_bodies, join_slides, split_slides

# 原稿をメインプロセスに描いて測ってもらう（server.SLIDE_CHECK の CheckBridge.check）
Check = Callable[[str], Awaitable[dict[str, Any]]]

# 道具の動きを画面に出すもの（learning-app が結果からスライドを開く）。読むだけの道具は出さない
VISIBLE_SLIDE_TOOLS = (
    "write_slide_artifact",
    "rewrite_slide_artifact",
    "edit_slide_artifact",
    "insert_slides",
    "delete_slides",
    "restore_slide_artifact_checkpoint",
)

SLIDES_INSTRUCTIONS = """\
# スライドを作るとき

学ぶ人に頼まれたら、学ぶ人のためのスライドを作り、学ぶ人と話しながら直していける。

1. まだ分からなければ、作る前に 2〜3 問だけ聞く: 前提知識（どこまで説明を省いてよいか）と、学んだことを何に使いたいか（例えの題材にする）。分かっていることは聞かない。
2. 身につけることと章立て（3〜4 章）を短く示し、この構成でよいかを確かめる。学ぶ人が構成を任せると言ったら、確かめずに作る。
3. 確かめられたら read_slide_artifact_guide で書き方を読み、原稿全体を書いて write_slide_artifact で作る。
4. 直すときは、read_slide_artifact で今の原稿を読んでから直す。スライドの番号は 1 から数える（表紙が 1 枚目）。
   - 一部を直す: edit_slide_artifact（原稿の中の文字列を置き換える。old_string は 1 か所に決まるだけ書く）
   - スライドを足す・消す: insert_slides・delete_slides
   - 構成から変える: rewrite_slide_artifact で全体を書き直す
   直す道具には、読んだときの content_hash（read_slide_artifact の先頭にある）を base_hash に渡す。道具の結果の content_hash が、次に直すときの base_hash になる。直す道具を同時に呼ばず、1 つずつ結果を見てから次を呼ぶ。
5. 道具の結果は次の会話に残らないので、artifact_id が分からなければ list_slide_artifacts で探す（学ぶ人に ID を聞かない）。前の状態に戻して（元に戻して）と言われたら restore_slide_artifact_checkpoint を呼ぶ。
6. 結果に problems があれば、そのスライドを直す。2 回直しても残るときは、直しきれなかったことを学ぶ人に伝える。

スライドの中身はスライドの欄に出るので、回答に原稿を貼らない。
"""

_GUIDE = Path(__file__).parent / "guide.md"
_NOT_FOUND = "変更していません: そのスライドは見つかりません。list_slide_artifacts で artifact_id を確かめてください。"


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


def _stale(artifact: Artifact, base_hash: str) -> str | None:
    if base_hash == _content_hash(artifact.source):
        return None
    return (
        "変更していません: 読んだ後に原稿が変わっています（同時に別の直しをした、学ぶ人が前のチェックポイントに戻したなど）。"
        "read_slide_artifact で読み直してから直してください。"
    )


def _result(
    artifact_id: str, title: str, checkpoint: int, markdown: str, problems: list[str]
) -> str:
    return json.dumps(
        {
            "artifact_id": artifact_id,
            "kind": SLIDES.name,
            "title": title,
            "checkpoint": checkpoint,
            "content_hash": _content_hash(markdown),
            "slide_count": len(split_slides(markdown)[1]),
            "problems": problems,
        },
        ensure_ascii=False,
    )


class _Refused(Exception):
    """変更せずに断る（理由は AI に返す）"""


class SlideTools:
    def __init__(self, *, repo: ArtifactRepository, check: Check) -> None:
        self._repo = repo
        self._check = check
        self._locks: dict[str, asyncio.Lock] = {}

    async def _change(
        self,
        ctx: RunContext[Any],
        artifact_id: str,
        base_hash: str | None,
        transform: Callable[[str], str],
    ) -> str:
        # 読む・確かめる・直す・測る・保存するまでを教材ごとに 1 つずつ行い、同時に呼ばれた直しが互いを消さないようにする
        async with self._locks.setdefault(artifact_id, asyncio.Lock()):
            artifact = self._repo.get(artifact_id)
            if artifact is None:
                return _NOT_FOUND
            if base_hash is not None and (stale := _stale(artifact, base_hash)):
                return stale
            try:
                markdown = transform(artifact.source)
            except _Refused as refused:
                return str(refused)
            return await self._save(ctx, artifact, markdown)

    async def _measure(self, markdown: str) -> list[str] | str:
        """メインプロセスで描いて測った問題。測れなかったときは、変更せずに断る文"""
        try:
            return _problems(await self._check(markdown))
        # メインプロセスが測れなかった・時間切れ（CheckBridge）
        except (RuntimeError, TimeoutError) as error:
            return f"変更していません: スライドを描いて測れませんでした（{error}）。少し待ってから、もう一度呼んでください。"

    async def _save(self, ctx: RunContext[Any], artifact: Artifact, markdown: str) -> str:
        problems = await self._measure(markdown)
        if isinstance(problems, str):
            return problems
        checkpoint = self._repo.add_checkpoint(artifact.id, source=markdown, run_id=ctx.run_id)
        return _result(artifact.id, artifact.title, checkpoint, markdown, problems)

    def read_slide_artifact_guide(self) -> str:
        """スライドの原稿（Marp の Markdown）の書き方を読む。原稿を書く前に読む。"""
        # 図の種類ごとの書き方は、使う種類だけを load_capability で読み込ませる（figure_capabilities）
        return _GUIDE.read_text()

    def list_slide_artifacts(self) -> str:
        """これまでに作ったスライドを、新しく作った・直した順に返す（ID・題・最新のチェックポイント・枚数）。"""
        artifacts = [self._repo.get(summary.id) for summary in self._repo.recent()]
        return json.dumps(
            [
                {
                    "artifact_id": d.id,
                    "title": d.title,
                    "checkpoint": d.current_checkpoint,
                    "slide_count": len(split_slides(d.source)[1]),
                }
                for d in artifacts
                if d is not None
            ],
            ensure_ascii=False,
        )

    def read_slide_artifact(self, artifact_id: str, start: int = 1, end: int | None = None) -> str:
        """スライドの最新のチェックポイントの原稿を、[スライド n] の番号を付けて読む。先頭に、直すときに渡す content_hash がある。

        Args:
            artifact_id: スライドの ID
            start: 読み始めるスライドの番号（1 から）
            end: 読み終えるスライドの番号（含む。省くと最後まで）
        """
        artifact = self._repo.get(artifact_id)
        if artifact is None:
            return _NOT_FOUND
        front, slides = split_slides(artifact.source)
        last = len(slides) if end is None else min(end, len(slides))
        content_hash = _content_hash(artifact.source)
        parts = [
            f"「{artifact.title}」 チェックポイント {artifact.current_checkpoint}（全 {len(slides)} 枚、content_hash {content_hash}）"
        ]
        if start <= 1:
            parts.append(f"[front matter]\n{front.strip()}")
        parts += [
            f"[スライド {n}]\n{slides[n - 1].strip(chr(10))}"
            for n in range(max(start, 1), last + 1)
        ]
        return "\n\n".join(parts)

    async def write_slide_artifact(self, ctx: RunContext[Any], title: str, markdown: str) -> str:
        """新しいスライドを作る。描いて測ってから、最初のチェックポイントとして保存する。

        Args:
            title: スライドの題
            markdown: 原稿全体（front matter から最後のスライドまで）
        """
        markdown = _lf(markdown)
        problems = await self._measure(markdown)
        if isinstance(problems, str):
            return problems
        artifact_id = self._repo.create(title=title, source=markdown, run_id=ctx.run_id)
        return _result(artifact_id, title, 1, markdown, problems)

    async def rewrite_slide_artifact(
        self, ctx: RunContext[Any], artifact_id: str, base_hash: str, markdown: str
    ) -> str:
        """スライドを丸ごと書き直す（構成から変えるとき）。

        Args:
            artifact_id: スライドの ID
            base_hash: 読んだときの content_hash
            markdown: 書き直した原稿全体（front matter から最後のスライドまで）
        """
        return await self._change(ctx, artifact_id, base_hash, lambda _: _lf(markdown))

    async def edit_slide_artifact(
        self,
        ctx: RunContext[Any],
        artifact_id: str,
        base_hash: str,
        old_string: str,
        new_string: str,
        replace_all: bool = False,
    ) -> str:
        """原稿の中の文字列をそのまま置き換える。old_string が見つからないか、2 か所以上にあって
        replace_all でないときは変更しない。

        Args:
            artifact_id: スライドの ID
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
                    "変更していません: old_string が原稿に見つかりません。read_slide_artifact で原稿を確かめてください。"
                )
            if count > 1 and not replace_all:
                raise _Refused(
                    f"変更していません: old_string が {count} か所にあります。前後を含めて 1 か所に決まるようにするか、"
                    "replace_all を true にしてください。"
                )
            return markdown.replace(old_string, new_string, -1 if replace_all else 1)

        return await self._change(ctx, artifact_id, base_hash, replace)

    async def insert_slides(
        self, ctx: RunContext[Any], artifact_id: str, base_hash: str, after: int, markdown: str
    ) -> str:
        """スライドを挿入する。

        Args:
            artifact_id: スライドの ID
            base_hash: 読んだときの content_hash
            after: この番号のスライドの後ろに入れる（0 なら先頭）
            markdown: 入れるスライドの本文。2 枚以上なら --- の行で区切る
        """

        def insert(current: str) -> str:
            front, slides = split_slides(current)
            if not 0 <= after <= len(slides):
                raise _Refused(f"変更していません: after は 0〜{len(slides)} で指定してください。")
            return join_slides(front, insert_bodies(slides, after, split_slides(_lf(markdown))[1]))

        return await self._change(ctx, artifact_id, base_hash, insert)

    async def delete_slides(
        self,
        ctx: RunContext[Any],
        artifact_id: str,
        base_hash: str,
        start: int,
        end: int | None = None,
    ) -> str:
        """スライドを削除する。

        Args:
            artifact_id: スライドの ID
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

        return await self._change(ctx, artifact_id, base_hash, delete)

    async def restore_slide_artifact_checkpoint(
        self, ctx: RunContext[Any], artifact_id: str, checkpoint: int
    ) -> str:
        """前のチェックポイントの原稿を、新しいチェックポイントとして保存し直す（チェックポイントの履歴は消さない）。

        Args:
            artifact_id: スライドの ID
            checkpoint: 戻したいチェックポイントの番号
        """
        artifact = self._repo.get(artifact_id)
        if artifact is None:
            return _NOT_FOUND
        markdown = self._repo.get_checkpoint(artifact_id, checkpoint)
        if markdown is None:
            return (
                f"変更していません: チェックポイント {checkpoint} はありません。"
                f"今は 1〜{artifact.current_checkpoint} です。"
            )
        return await self._change(ctx, artifact_id, None, lambda _: markdown)


def slide_tools(
    *, repo: ArtifactRepository, check: Check
) -> list[Callable[..., Awaitable[str] | str]]:
    tools = SlideTools(repo=repo, check=check)
    return [
        tools.read_slide_artifact_guide,
        tools.list_slide_artifacts,
        tools.read_slide_artifact,
        tools.write_slide_artifact,
        tools.rewrite_slide_artifact,
        tools.edit_slide_artifact,
        tools.insert_slides,
        tools.delete_slides,
        tools.restore_slide_artifact_checkpoint,
    ]
