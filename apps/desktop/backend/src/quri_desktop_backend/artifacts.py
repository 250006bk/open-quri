"""手元の教材（スライド・HTML・テキスト）を教材のフォルダにチェックポイントごとに保存し、learning-app に返す（デスクトップ版だけの API）"""

import json
import os
import secrets
import tempfile
import threading
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path as FilePath
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Path, Request
from py_models.generated.desktop_models import Artifact as ArtifactModel
from py_models.generated.desktop_models import ArtifactCheckpoint as ArtifactCheckpointModel
from py_models.generated.desktop_models import (
    ArtifactCheckpointSummary,
    ArtifactListItem,
    ArtifactListResponse,
    ErrorResponse,
    HtmlArtifact,
    HtmlArtifactCheckpoint,
    MarkdownArtifact,
    MarkdownArtifactCheckpoint,
    SlidesArtifact,
    SlidesArtifactCheckpoint,
)
from py_models.generated.desktop_models import ArtifactKind as ArtifactKindModel

FORMAT_VERSION = 1
_MANIFEST = "manifest.json"
_LOCAL = ".local"


@dataclass(frozen=True)
class ArtifactKind:
    """目録の kind と、最新の原稿を置くファイル（チェックポイントのファイルも同じ拡張子にする）"""

    name: str
    source_file: str

    @property
    def extension(self) -> str:
        return FilePath(self.source_file).suffix


SLIDES = ArtifactKind(name="slides", source_file="slides.md")
HTML = ArtifactKind(name="html", source_file="index.html")
MARKDOWN = ArtifactKind(name="markdown", source_file="index.md")
_KINDS = {kind.name: kind for kind in (SLIDES, HTML, MARKDOWN)}


@dataclass(frozen=True)
class ArtifactCheckpoint:
    checkpoint: int
    created_at: str


@dataclass(frozen=True)
class ArtifactSummary:
    """原稿を読まずに分かること（一覧に使う）"""

    id: str
    kind: ArtifactKind
    title: str
    updated_at: str


@dataclass(frozen=True)
class CheckpointSource:
    kind: ArtifactKind
    source: str


@dataclass(frozen=True)
class Artifact:
    id: str
    kind: ArtifactKind
    title: str
    current_checkpoint: int
    source: str
    checkpoints: tuple[ArtifactCheckpoint, ...]


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _write_atomically(path: FilePath, text: str) -> None:
    # 書く途中で止まっても、読む側が半端なファイルを見ないよう、同じフォルダに書いてから置き換える
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, prefix=f".{path.name}.")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="") as file:
            file.write(text)
        os.replace(tmp, path)
    except BaseException:
        FilePath(tmp).unlink(missing_ok=True)
        raise


class _ArtifactLocks:
    def __init__(self) -> None:
        self._locks: dict[str, threading.Lock] = {}
        self._guard = threading.Lock()

    def lock_for(self, artifact_id: str) -> threading.Lock:
        with self._guard:
            return self._locks.setdefault(artifact_id, threading.Lock())


class ArtifactReader:
    """教材の置き場所を読む。kind を決めるとその種類だけを、決めなければすべての種類を読む。書くのは of(kind) が返す ArtifactRepository"""

    def __init__(
        self,
        root: FilePath,
        *,
        kind: ArtifactKind | None = None,
        _locks: _ArtifactLocks | None = None,
    ) -> None:
        self._root = root
        self._kind = kind
        root.mkdir(parents=True, exist_ok=True)
        self._locks = _locks or _ArtifactLocks()

    def of(self, kind: ArtifactKind) -> "ArtifactRepository":
        """同じ置き場所の、1 つの種類を読み書きするもの。読む側と書く側が同じ教材を同時に触らないよう、ロックを共有する"""
        return ArtifactRepository(self._root, kind=kind, _locks=self._locks)

    def _lock(self, artifact_id: str) -> threading.Lock:
        # チェックポイントの一覧を読んでから書き終えるまでを教材ごとに排他し、同時に足したチェックポイントが同じ番号にならないようにする
        return self._locks.lock_for(artifact_id)

    def _entry(self, artifact_id: str) -> tuple[FilePath, ArtifactKind, dict[str, Any]] | None:
        """教材のフォルダと種類と目録。この置き場所が扱わない教材は None"""
        # ID は UUID だけを受け付け、教材の置き場所の外を指させない
        try:
            canonical = str(uuid.UUID(artifact_id))
        except ValueError:
            return None
        if canonical != artifact_id:
            return None
        folder = self._root / canonical
        if not (folder / _MANIFEST).is_file():
            return None
        manifest = json.loads((folder / _MANIFEST).read_text(encoding="utf-8", newline=""))
        # 知らない種類のフォルダが 1 つあっても全体を倒さないよう、ないものとして扱う。種類を決めているときは、ほかの種類の教材も同じ
        kind = _KINDS.get(manifest["kind"])
        if kind is None or (self._kind is not None and kind != self._kind):
            return None
        return folder, kind, manifest

    def _folder(self, artifact_id: str) -> FilePath | None:
        entry = self._entry(artifact_id)
        return None if entry is None else entry[0]

    def _checkpoints(self, folder: FilePath) -> list[dict[str, Any]]:
        return json.loads(
            (folder / _LOCAL / "checkpoints.json").read_text(encoding="utf-8", newline="")
        )

    # API は最新の原稿のファイル（書き出しやほかのアプリで開くための写し）ではなく、一覧が指すチェックポイントから読む
    def _read_checkpoint(self, folder: FilePath, entry: dict[str, Any]) -> str:
        return (folder / _LOCAL / "checkpoints" / entry["file"]).read_text(
            encoding="utf-8", newline=""
        )

    def get(self, artifact_id: str) -> Artifact | None:
        entry = self._entry(artifact_id)
        if entry is None:
            return None
        folder, kind, manifest = entry
        # 書き換えで前のファイルを消すので、一覧を読んでから原稿を読み終えるまでも同じロックで排他する
        with self._lock(artifact_id):
            checkpoints = self._checkpoints(folder)
            source = self._read_checkpoint(folder, checkpoints[-1])
        return Artifact(
            id=artifact_id,
            kind=kind,
            title=manifest["title"],
            current_checkpoint=checkpoints[-1]["checkpoint"],
            source=source,
            checkpoints=tuple(
                ArtifactCheckpoint(checkpoint=v["checkpoint"], created_at=v["created_at"])
                for v in checkpoints
            ),
        )

    def recent(self, limit: int | None = None) -> list[Artifact]:
        """新しく作った・直した順に返す"""
        artifacts = [
            artifact
            for folder in self._root.iterdir()
            if (artifact := self.get(folder.name)) is not None
        ]
        artifacts.sort(key=lambda artifact: artifact.checkpoints[-1].created_at, reverse=True)
        return artifacts[:limit]

    def summaries(self) -> list[ArtifactSummary]:
        """新しく作った・直した順に返す。目録とチェックポイントの一覧だけを読み、原稿は読まない"""
        entries = (self._entry(path.name) for path in self._root.iterdir())
        summaries = [
            ArtifactSummary(
                id=folder.name,
                kind=kind,
                title=manifest["title"],
                updated_at=self._checkpoints(folder)[-1]["created_at"],
            )
            for folder, kind, manifest in (entry for entry in entries if entry is not None)
        ]
        summaries.sort(key=lambda summary: summary.updated_at, reverse=True)
        return summaries

    def get_checkpoint(self, artifact_id: str, checkpoint: int) -> CheckpointSource | None:
        entry = self._entry(artifact_id)
        if entry is None:
            return None
        folder, kind, _ = entry
        with self._lock(artifact_id):
            checkpoints = self._checkpoints(folder)
            found = next((v for v in checkpoints if v["checkpoint"] == checkpoint), None)
            if found is None:
                return None
            return CheckpointSource(kind=kind, source=self._read_checkpoint(folder, found))


class ArtifactRepository(ArtifactReader):
    """1 つの種類の教材を読み書きする"""

    def __init__(
        self, root: FilePath, *, kind: ArtifactKind, _locks: _ArtifactLocks | None = None
    ) -> None:
        super().__init__(root, kind=kind, _locks=_locks)
        self._kind: ArtifactKind = kind

    def _save_checkpoint(
        self, folder: FilePath, checkpoints: list[dict[str, Any]], source: str
    ) -> None:
        latest = checkpoints[-1]
        previous_file = latest.get("file")
        extension = self._kind.extension
        # 同じチェックポイントを書き換えるときも別の名前のファイルに書く（一覧が切り替わるまで、前の原稿を読めるように）
        latest["file"] = (
            f"{latest['checkpoint']}{extension}"
            if previous_file is None
            else f"{latest['checkpoint']}.{secrets.token_hex(4)}{extension}"
        )
        _write_atomically(folder / _LOCAL / "checkpoints" / latest["file"], source)
        _write_atomically(folder / self._kind.source_file, source)
        # チェックポイントの一覧を最後に書き、一覧に載ったチェックポイントだけを読む（途中で止まっても、読む側は前のチェックポイントのまま揃う）
        _write_atomically(
            folder / _LOCAL / "checkpoints.json",
            json.dumps(checkpoints, ensure_ascii=False, indent=2),
        )
        if previous_file is not None:
            (folder / _LOCAL / "checkpoints" / previous_file).unlink(missing_ok=True)

    def create(self, *, title: str, source: str, run_id: str | None = None) -> str:
        artifact_id = str(uuid.uuid4())
        folder = self._root / artifact_id
        _write_atomically(folder / ".gitignore", f"{_LOCAL}/\n")
        self._save_checkpoint(
            folder, [{"checkpoint": 1, "created_at": _now(), "run_id": run_id}], source
        )
        # 目録を最後に置く（目録のあるフォルダだけを教材として扱う）
        _write_atomically(
            folder / _MANIFEST,
            json.dumps(
                {"format_version": FORMAT_VERSION, "kind": self._kind.name, "title": title},
                ensure_ascii=False,
                indent=2,
            ),
        )
        return artifact_id

    def add_checkpoint(self, artifact_id: str, *, source: str, run_id: str | None = None) -> int:
        """新しいチェックポイントとして保存する。最新のチェックポイントが同じ返事（run_id）で作ったものなら、チェックポイントを増やさずに書き換える"""
        folder = self._folder(artifact_id)
        if folder is None:
            raise KeyError(artifact_id)
        with self._lock(artifact_id):
            checkpoints = self._checkpoints(folder)
            latest = checkpoints[-1]
            if run_id is not None and latest.get("run_id") == run_id:
                latest["created_at"] = _now()
            else:
                checkpoints.append(
                    {"checkpoint": latest["checkpoint"] + 1, "created_at": _now(), "run_id": run_id}
                )
            self._save_checkpoint(folder, checkpoints, source)
            return checkpoints[-1]["checkpoint"]


def _checkpoint_summaries(artifact: Artifact) -> list[ArtifactCheckpointSummary]:
    return [
        ArtifactCheckpointSummary(
            checkpoint=v.checkpoint, created_at=datetime.fromisoformat(v.created_at)
        )
        for v in artifact.checkpoints
    ]


artifacts_router = APIRouter(prefix="/v1/artifacts")


def _artifact_model(artifact: Artifact) -> ArtifactModel:
    # 応答の形は種類で決まる。原稿の欄の名前は、形式に合わせて種類ごとに変える
    id_ = UUID(artifact.id)
    checkpoints = _checkpoint_summaries(artifact)
    match artifact.kind.name:
        case "slides":
            return ArtifactModel(
                SlidesArtifact(
                    id=id_,
                    kind="slides",
                    title=artifact.title,
                    current_checkpoint=artifact.current_checkpoint,
                    checkpoints=checkpoints,
                    markdown=artifact.source,
                )
            )
        case "html":
            return ArtifactModel(
                HtmlArtifact(
                    id=id_,
                    kind="html",
                    title=artifact.title,
                    current_checkpoint=artifact.current_checkpoint,
                    checkpoints=checkpoints,
                    html=artifact.source,
                )
            )
        case "markdown":
            return ArtifactModel(
                MarkdownArtifact(
                    id=id_,
                    kind="markdown",
                    title=artifact.title,
                    current_checkpoint=artifact.current_checkpoint,
                    checkpoints=checkpoints,
                    markdown=artifact.source,
                )
            )
    raise ValueError(artifact.kind.name)


def _checkpoint_model(checkpoint: int, found: CheckpointSource) -> ArtifactCheckpointModel:
    match found.kind.name:
        case "slides":
            return ArtifactCheckpointModel(
                SlidesArtifactCheckpoint(
                    kind="slides", checkpoint=checkpoint, markdown=found.source
                )
            )
        case "html":
            return ArtifactCheckpointModel(
                HtmlArtifactCheckpoint(kind="html", checkpoint=checkpoint, html=found.source)
            )
        case "markdown":
            return ArtifactCheckpointModel(
                MarkdownArtifactCheckpoint(
                    kind="markdown", checkpoint=checkpoint, markdown=found.source
                )
            )
    raise ValueError(found.kind.name)


def _artifact_reader(request: Request) -> ArtifactReader:
    return request.app.state.artifact_reader


@artifacts_router.get("")
def list_artifacts(request: Request) -> ArtifactListResponse:
    return ArtifactListResponse(
        items=[
            ArtifactListItem(
                id=UUID(summary.id),
                kind=ArtifactKindModel(summary.kind.name),
                title=summary.title,
                updated_at=datetime.fromisoformat(summary.updated_at),
            )
            for summary in _artifact_reader(request).summaries()
        ]
    )


@artifacts_router.get(
    "/{artifact_id}",
    responses={404: {"model": ErrorResponse, "description": "指定された教材が存在しない"}},
)
def get_artifact(artifact_id: UUID, request: Request) -> ArtifactModel:
    artifact = _artifact_reader(request).get(str(artifact_id))
    if artifact is None:
        raise HTTPException(status_code=404, detail="教材が見つかりません")
    return _artifact_model(artifact)


@artifacts_router.get(
    "/{artifact_id}/checkpoints/{checkpoint}",
    responses={
        404: {
            "model": ErrorResponse,
            "description": "指定された教材かチェックポイントが存在しない",
        }
    },
)
def get_artifact_checkpoint(
    artifact_id: UUID, checkpoint: Annotated[int, Path(ge=1)], request: Request
) -> ArtifactCheckpointModel:
    found = _artifact_reader(request).get_checkpoint(str(artifact_id), checkpoint)
    if found is None:
        raise HTTPException(status_code=404, detail="教材のチェックポイントが見つかりません")
    return _checkpoint_model(checkpoint, found)
