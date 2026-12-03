"""教材の種類に依らない AI のツールの核（教材ごとに 1 つずつ、読む・古くないか確かめる・直す・確かめる・保存する）"""

import asyncio
import hashlib
import json
from collections.abc import Awaitable, Callable
from typing import Any, Literal

from pydantic_ai import RunContext

from quri_desktop_backend.artifacts import ArtifactRepository

# 原稿を確かめ、結果に足す種類ごとの欄を返す。確かめられないときは Refused を投げる
Inspect = Callable[[str], Awaitable[dict[str, Any]]]


def content_hash(source: str) -> str:
    return hashlib.sha256(source.encode()).hexdigest()[:12]


def source_lines(source: str) -> list[str]:
    # 末尾の改行の後ろは行に数えない（エディタの行番号に合わせる）
    lines = source.split("\n")
    return lines[:-1] if lines[-1] == "" else lines


# 書くツールが断った理由のコード（結果の reason。数えたり見分けたりする側が読む）
RefusalReason = Literal[
    "not_found",
    "stale",
    "old_string_not_found",
    "old_string_ambiguous",
    "checkpoint_not_found",
    "too_large",
    "check_failed",
    "invalid_range",
    "would_delete_all",
]


class Refused(Exception):
    """変更せずに断る（理由のコードと、AI が読む文を結果に返す）"""

    def __init__(self, reason: RefusalReason, message: str) -> None:
        super().__init__(message)
        self.reason = reason


def _refusal(reason: RefusalReason, message: str) -> str:
    return json.dumps(
        {"status": "refused", "reason": reason, "message": message}, ensure_ascii=False
    )


class ArtifactEditor:
    def __init__(
        self,
        *,
        repo: ArtifactRepository,
        kind: str,
        inspect: Inspect,
        noun: str,
        list_tool: str,
        read_tool: str,
    ) -> None:
        self._repo = repo
        self._kind = kind
        self._inspect = inspect
        self._read_tool = read_tool
        self._locks: dict[str, asyncio.Lock] = {}
        self.not_found = f"変更していません: {noun}は見つかりません。{list_tool} で artifact_id を確かめてください。"

    def list_summaries(self) -> str:
        """新しく作った・直した順に、ID・題・最新のチェックポイント・行数を JSON で返す"""
        artifacts = [self._repo.get(summary.id) for summary in self._repo.recent()]
        return json.dumps(
            [
                {
                    "artifact_id": m.id,
                    "title": m.title,
                    "checkpoint": m.current_checkpoint,
                    "lines": len(source_lines(m.source)),
                }
                for m in artifacts
                if m is not None
            ],
            ensure_ascii=False,
        )

    def read_numbered(self, artifact_id: str, start_line: int, end_line: int | None) -> str:
        """最新のチェックポイントの原稿を、題・チェックポイント・行数・content_hash の見出しと行番号を付けて返す"""
        artifact = self._repo.get(artifact_id)
        if artifact is None:
            return self.not_found
        lines = source_lines(artifact.source)
        last = len(lines) if end_line is None else min(end_line, len(lines))
        header = (
            f"「{artifact.title}」 チェックポイント {artifact.current_checkpoint}"
            f"（全 {len(lines)} 行、content_hash {content_hash(artifact.source)}）"
        )
        numbered = [f"{n:>5}\t{lines[n - 1]}" for n in range(max(start_line, 1), last + 1)]
        return "\n".join([header, *numbered])

    def _result(
        self, artifact_id: str, title: str, checkpoint: int, source: str, fields: dict[str, Any]
    ) -> str:
        return json.dumps(
            {
                "status": "saved",
                "artifact_id": artifact_id,
                "kind": self._kind,
                "title": title,
                "checkpoint": checkpoint,
                "content_hash": content_hash(source),
                **fields,
            },
            ensure_ascii=False,
        )

    async def create(self, ctx: RunContext[Any], title: str, source: str) -> str:
        try:
            fields = await self._inspect(source)
        except Refused as refused:
            return _refusal(refused.reason, str(refused))
        artifact_id = self._repo.create(title=title, source=source, run_id=ctx.run_id)
        return self._result(artifact_id, title, 1, source, fields)

    async def change(
        self,
        ctx: RunContext[Any],
        artifact_id: str,
        base_hash: str | None,
        transform: Callable[[str], str],
    ) -> str:
        # 読む・古くないか確かめる・直す・確かめる・保存するまでを教材ごとに 1 つずつ行い、同時に呼ばれた直しが互いを消さないようにする
        async with self._locks.setdefault(artifact_id, asyncio.Lock()):
            artifact = self._repo.get(artifact_id)
            if artifact is None:
                return _refusal("not_found", self.not_found)
            if base_hash is not None and base_hash != content_hash(artifact.source):
                return _refusal(
                    "stale",
                    "変更していません: 読んだ後に原稿が変わっています（同時に別の直しをした、学ぶ人が前のチェックポイントに戻したなど）。"
                    f"{self._read_tool} で読み直してから直してください。",
                )
            try:
                source = transform(artifact.source)
                fields = await self._inspect(source)
            except Refused as refused:
                return _refusal(refused.reason, str(refused))
            checkpoint = self._repo.add_checkpoint(artifact.id, source=source, run_id=ctx.run_id)
            return self._result(artifact.id, artifact.title, checkpoint, source, fields)

    async def replace(
        self,
        ctx: RunContext[Any],
        artifact_id: str,
        base_hash: str,
        old_string: str,
        new_string: str,
        replace_all: bool,
    ) -> str:
        def apply(source: str) -> str:
            count = source.count(old_string) if old_string else 0
            if count == 0:
                raise Refused(
                    "old_string_not_found",
                    f"変更していません: old_string が原稿に見つかりません。{self._read_tool} で原稿を確かめてください。",
                )
            if count > 1 and not replace_all:
                raise Refused(
                    "old_string_ambiguous",
                    f"変更していません: old_string が {count} か所にあります。前後を含めて 1 か所に決まるようにするか、"
                    "replace_all を true にしてください。",
                )
            return source.replace(old_string, new_string, -1 if replace_all else 1)

        return await self.change(ctx, artifact_id, base_hash, apply)

    async def restore(self, ctx: RunContext[Any], artifact_id: str, checkpoint: int) -> str:
        artifact = self._repo.get(artifact_id)
        if artifact is None:
            return _refusal("not_found", self.not_found)
        source = self._repo.get_checkpoint(artifact_id, checkpoint)
        if source is None:
            return _refusal(
                "checkpoint_not_found",
                f"変更していません: チェックポイント {checkpoint} はありません。"
                f"今は 1〜{artifact.current_checkpoint} です。",
            )
        return await self.change(ctx, artifact_id, None, lambda _: source)
