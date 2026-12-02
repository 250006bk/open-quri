"""チャットの AI が HTML の教材を読み書きする道具（コードを直す Read・Edit・Write にならう）と、その使い方の指示"""

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

from pydantic_ai import RunContext

from quri_desktop_backend.artifacts import HTML, Artifact, ArtifactRepository

# HTML をメインプロセスに囲って描き、確かめてもらう（server.HTML_CHECK の CheckBridge.check）
Check = Callable[[str], Awaitable[dict[str, Any]]]

# 道具の動きを画面に出すもの（learning-app が結果から教材を開く）。読むだけの道具は出さない
VISIBLE_HTML_TOOLS = (
    "write_html_artifact",
    "rewrite_html_artifact",
    "edit_html_artifact",
    "restore_html_artifact_checkpoint",
)

HTML_INSTRUCTIONS = """\
# 操作できる教材（HTML）を作るとき

学ぶ人に、操作して確かめられるもの（操作できる教材、シミュレーション、ゲーム、診断、クイズ）を頼まれたら、1 つの HTML ファイルの教材を作り、学ぶ人と話しながら直していける。スライドを頼まれたときは、これまでどおりスライドを作る。

1. まだ分からなければ、作る前に 2 問まで聞く: 前提知識と、できるようになりたいこと。分かっていることは聞かない。
2. 身につけることと、学ぶ人が何を操作して何を確かめるかを 2〜3 行で示す。
3. 続けて read_html_artifact_guide で作り方を読み、HTML 全体を書いて write_html_artifact で作る。
4. 直すときは、read_html_artifact で今の原稿を読んでから直す。
   - 一部を直す: edit_html_artifact（原稿の中の文字列を置き換える。old_string は 1 か所に決まるだけ書き、行番号は含めない）
   - 作りから変える: rewrite_html_artifact で全体を書き直す
   直す道具には、読んだときの content_hash（read_html_artifact の先頭にある）を base_hash に渡す。道具の結果の content_hash が、次に直すときの base_hash になる。直す道具を同時に呼ばず、1 つずつ結果を見てから次を呼ぶ。
5. 道具の結果は次の会話に残らないので、artifact_id が分からなければ list_html_artifacts で探す（学ぶ人に ID を聞かない）。前の状態に戻して（元に戻して）と言われたら restore_html_artifact_checkpoint を呼ぶ。
6. 結果に problems があれば直す。2 回直しても残るときは、直しきれなかったことを学ぶ人に伝える。

教材の中身は教材の欄に出るので、回答に HTML を貼らない。
"""

# 描いて確かめる時間と、AI が読み直す量を抑える（作り方にも書いてある上限）
_MAX_HTML_LENGTH = 300_000

_GUIDE = Path(__file__).parent / "guide.md"
_NOT_FOUND = (
    "変更していません: その HTML の教材は見つかりません。"
    "list_html_artifacts で artifact_id を確かめてください。"
)


def _problems(report: dict[str, Any]) -> list[str]:
    problems = [f"スクリプトのエラー: {error}" for error in report.get("errors", [])]
    problems += [
        f"外から読み込もうとして止められた: {load}（外部の読み込みは使えない）"
        for load in report.get("blocked", [])
    ]
    if report.get("textLength") == 0:
        problems.append("何も表示されていない")
    if report.get("overflowsWidth"):
        problems.append("幅 360px で横にはみ出している（教材の欄は狭くなることがある）")
    if report.get("interactive") == 0:
        problems.append("操作できる部品（ボタンや入力欄）がない")
    return problems


def _content_hash(html: str) -> str:
    return hashlib.sha256(html.encode()).hexdigest()[:12]


def _lines(html: str) -> list[str]:
    # 末尾の改行の後ろは行に数えない（エディタの行番号に合わせる）
    lines = html.split("\n")
    return lines[:-1] if lines[-1] == "" else lines


def _stale(artifact: Artifact, base_hash: str) -> str | None:
    if base_hash == _content_hash(artifact.source):
        return None
    return (
        "変更していません: 読んだ後に原稿が変わっています（同時に別の直しをした、学ぶ人が前のチェックポイントに戻したなど）。"
        "read_html_artifact で読み直してから直してください。"
    )


def _result(
    artifact_id: str, title: str, checkpoint: int, html: str, report: dict[str, Any]
) -> str:
    return json.dumps(
        {
            "artifact_id": artifact_id,
            "kind": HTML.name,
            "title": title,
            "checkpoint": checkpoint,
            "content_hash": _content_hash(html),
            "lines": len(_lines(html)),
            # ボタンを 1 回ずつ押すだけでは活動を終えられない教材もあるので、問題にはせず検証で数えるために返す
            "reported": bool(report.get("reported")),
            "problems": _problems(report),
        },
        ensure_ascii=False,
    )


class _Refused(Exception):
    """変更せずに断る（理由は AI に返す）"""


class HtmlTools:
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
        # 読む・古くないか確かめる・直す・描いて確かめる・保存するまでを教材ごとに 1 つずつ行い、同時に呼ばれた直しが互いを消さないようにする
        async with self._locks.setdefault(artifact_id, asyncio.Lock()):
            artifact = self._repo.get(artifact_id)
            if artifact is None:
                return _NOT_FOUND
            if base_hash is not None and (stale := _stale(artifact, base_hash)):
                return stale
            try:
                html = transform(artifact.source)
            except _Refused as refused:
                return str(refused)
            return await self._save(ctx, artifact, html)

    async def _measure(self, html: str) -> dict[str, Any] | str:
        """メインプロセスで囲って描き、確かめた結果。確かめられないときは、変更せずに断る文"""
        if len(html) > _MAX_HTML_LENGTH:
            return (
                f"変更していません: HTML が長すぎます（{len(html)} 文字。上限は {_MAX_HTML_LENGTH} 文字）。"
                "説明や部品を絞るか、繰り返す部分を JavaScript で作るなどして短くしてください。"
            )
        try:
            return await self._check(html)
        # メインプロセスが確かめられなかった・時間切れ（CheckBridge）
        except (RuntimeError, TimeoutError) as error:
            return f"変更していません: HTML の教材を描いて確かめられませんでした（{error}）。少し待ってから、もう一度呼んでください。"

    async def _save(self, ctx: RunContext[Any], artifact: Artifact, html: str) -> str:
        report = await self._measure(html)
        if isinstance(report, str):
            return report
        checkpoint = self._repo.add_checkpoint(artifact.id, source=html, run_id=ctx.run_id)
        return _result(artifact.id, artifact.title, checkpoint, html, report)

    def read_html_artifact_guide(self) -> str:
        """HTML の教材の作り方（使えないもの、見た目、学びの組み立て、結果の知らせ方）を読む。HTML を書く前に読む。"""
        return _GUIDE.read_text()

    def list_html_artifacts(self) -> str:
        """これまでに作った HTML の教材を、新しく作った・直した順に返す（ID・題・最新のチェックポイント・行数）。"""
        artifacts = [self._repo.get(summary.id) for summary in self._repo.recent()]
        return json.dumps(
            [
                {
                    "artifact_id": m.id,
                    "title": m.title,
                    "checkpoint": m.current_checkpoint,
                    "lines": len(_lines(m.source)),
                }
                for m in artifacts
                if m is not None
            ],
            ensure_ascii=False,
        )

    def read_html_artifact(
        self, artifact_id: str, start_line: int = 1, end_line: int | None = None
    ) -> str:
        """HTML の教材の最新のチェックポイントの原稿を、行番号を付けて読む。先頭に、直すときに渡す content_hash がある。

        Args:
            artifact_id: HTML の教材の ID
            start_line: 読み始める行の番号（1 から）
            end_line: 読み終える行の番号（含む。省くと最後まで）
        """
        artifact = self._repo.get(artifact_id)
        if artifact is None:
            return _NOT_FOUND
        lines = _lines(artifact.source)
        last = len(lines) if end_line is None else min(end_line, len(lines))
        header = (
            f"「{artifact.title}」 チェックポイント {artifact.current_checkpoint}"
            f"（全 {len(lines)} 行、content_hash {_content_hash(artifact.source)}）"
        )
        numbered = [f"{n:>5}\t{lines[n - 1]}" for n in range(max(start_line, 1), last + 1)]
        return "\n".join([header, *numbered])

    async def write_html_artifact(self, ctx: RunContext[Any], title: str, html: str) -> str:
        """新しい HTML の教材を作る。描いて確かめてから、最初のチェックポイントとして保存する。

        Args:
            title: 教材の題
            html: HTML 文書全体（<!doctype html> から </html> まで）
        """
        report = await self._measure(html)
        if isinstance(report, str):
            return report
        artifact_id = self._repo.create(title=title, source=html, run_id=ctx.run_id)
        return _result(artifact_id, title, 1, html, report)

    async def rewrite_html_artifact(
        self, ctx: RunContext[Any], artifact_id: str, base_hash: str, html: str
    ) -> str:
        """HTML の教材を丸ごと書き直す（作りから変えるとき）。

        Args:
            artifact_id: HTML の教材の ID
            base_hash: 読んだときの content_hash
            html: 書き直した HTML 文書全体
        """
        return await self._change(ctx, artifact_id, base_hash, lambda _: html)

    async def edit_html_artifact(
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
            artifact_id: HTML の教材の ID
            base_hash: 読んだときの content_hash
            old_string: 置き換える文字列（原稿のとおりに。read_html_artifact の行番号とその後のタブは含めない）
            new_string: 置き換えた後の文字列
            replace_all: すべての箇所を置き換えるか
        """

        def replace(html: str) -> str:
            count = html.count(old_string) if old_string else 0
            if count == 0:
                raise _Refused(
                    "変更していません: old_string が原稿に見つかりません。read_html_artifact で原稿を確かめてください。"
                )
            if count > 1 and not replace_all:
                raise _Refused(
                    f"変更していません: old_string が {count} か所にあります。前後を含めて 1 か所に決まるようにするか、"
                    "replace_all を true にしてください。"
                )
            return html.replace(old_string, new_string, -1 if replace_all else 1)

        return await self._change(ctx, artifact_id, base_hash, replace)

    async def restore_html_artifact_checkpoint(
        self, ctx: RunContext[Any], artifact_id: str, checkpoint: int
    ) -> str:
        """前のチェックポイントの原稿を、新しいチェックポイントとして保存し直す（チェックポイントの履歴は消さない）。

        Args:
            artifact_id: HTML の教材の ID
            checkpoint: 戻したいチェックポイントの番号
        """
        artifact = self._repo.get(artifact_id)
        if artifact is None:
            return _NOT_FOUND
        html = self._repo.get_checkpoint(artifact_id, checkpoint)
        if html is None:
            return (
                f"変更していません: チェックポイント {checkpoint} はありません。"
                f"今は 1〜{artifact.current_checkpoint} です。"
            )
        return await self._change(ctx, artifact_id, None, lambda _: html)


def html_tools(
    *, repo: ArtifactRepository, check: Check
) -> list[Callable[..., Awaitable[str] | str]]:
    tools = HtmlTools(repo=repo, check=check)
    return [
        tools.read_html_artifact_guide,
        tools.list_html_artifacts,
        tools.read_html_artifact,
        tools.write_html_artifact,
        tools.rewrite_html_artifact,
        tools.edit_html_artifact,
        tools.restore_html_artifact_checkpoint,
    ]
