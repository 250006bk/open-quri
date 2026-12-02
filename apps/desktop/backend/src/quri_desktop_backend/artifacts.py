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
from py_models.generated.desktop_models import ArtifactCheckpointSummary, ErrorResponse
from py_models.generated.desktop_models import HtmlArtifact as HtmlArtifactModel
from py_models.generated.desktop_models import (
    HtmlArtifactCheckpoint as HtmlArtifactCheckpointModel,
)
from py_models.generated.desktop_models import MarkdownArtifact as MarkdownArtifactModel
from py_models.generated.desktop_models import (
    MarkdownArtifactCheckpoint as MarkdownArtifactCheckpointModel,
)
from py_models.generated.desktop_models import SlideArtifact as SlideArtifactModel
from py_models.generated.desktop_models import (
    SlideArtifactCheckpoint as SlideArtifactCheckpointModel,
)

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


@dataclass(frozen=True)
class ArtifactCheckpoint:
    checkpoint: int
    created_at: str


@dataclass(frozen=True)
class ArtifactSummary:
    id: str
    title: str
    current_checkpoint: int


@dataclass(frozen=True)
class Artifact:
    id: str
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


class ArtifactRepository:
    def __init__(self, root: FilePath, *, kind: ArtifactKind) -> None:
        self._root = root
        self._kind = kind
        root.mkdir(parents=True, exist_ok=True)
        self._locks: dict[str, threading.Lock] = {}
        self._locks_guard = threading.Lock()

    def _lock(self, artifact_id: str) -> threading.Lock:
        # チェックポイントの一覧を読んでから書き終えるまでを教材ごとに排他し、同時に足したチェックポイントが同じ番号にならないようにする
        with self._locks_guard:
            return self._locks.setdefault(artifact_id, threading.Lock())

    def _folder(self, artifact_id: str) -> FilePath | None:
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
        # 種類の違う教材も同じ置き場所にあるので、目録の種類が違うフォルダはないものとして扱う
        manifest = json.loads((folder / _MANIFEST).read_text(encoding="utf-8", newline=""))
        return folder if manifest["kind"] == self._kind.name else None

    def _checkpoints(self, folder: FilePath) -> list[dict[str, Any]]:
        return json.loads(
            (folder / _LOCAL / "checkpoints.json").read_text(encoding="utf-8", newline="")
        )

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

    # API は最新の原稿のファイル（書き出しやほかのアプリで開くための写し）ではなく、一覧が指すチェックポイントから読む
    def _read_checkpoint(self, folder: FilePath, entry: dict[str, Any]) -> str:
        file = entry.get("file", f"{entry['checkpoint']}{self._kind.extension}")
        return (folder / _LOCAL / "checkpoints" / file).read_text(encoding="utf-8", newline="")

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

    def get(self, artifact_id: str) -> Artifact | None:
        folder = self._folder(artifact_id)
        if folder is None:
            return None
        manifest = json.loads((folder / _MANIFEST).read_text(encoding="utf-8", newline=""))
        # 書き換えで前のファイルを消すので、一覧を読んでから原稿を読み終えるまでも同じロックで排他する
        with self._lock(artifact_id):
            checkpoints = self._checkpoints(folder)
            source = self._read_checkpoint(folder, checkpoints[-1])
        return Artifact(
            id=artifact_id,
            title=manifest["title"],
            current_checkpoint=checkpoints[-1]["checkpoint"],
            source=source,
            checkpoints=tuple(
                ArtifactCheckpoint(checkpoint=v["checkpoint"], created_at=v["created_at"])
                for v in checkpoints
            ),
        )

    def recent(self, limit: int | None = None) -> list[ArtifactSummary]:
        """新しく作った・直した順に返す"""
        artifacts = [
            artifact
            for folder in self._root.iterdir()
            if (artifact := self.get(folder.name)) is not None
        ]
        artifacts.sort(key=lambda artifact: artifact.checkpoints[-1].created_at, reverse=True)
        return [
            ArtifactSummary(id=m.id, title=m.title, current_checkpoint=m.current_checkpoint)
            for m in artifacts[:limit]
        ]

    def get_checkpoint(self, artifact_id: str, checkpoint: int) -> str | None:
        folder = self._folder(artifact_id)
        if folder is None:
            return None
        with self._lock(artifact_id):
            checkpoints = self._checkpoints(folder)
            entry = next((v for v in checkpoints if v["checkpoint"] == checkpoint), None)
            return self._read_checkpoint(folder, entry) if entry else None


def _checkpoint_summaries(artifact: Artifact) -> list[ArtifactCheckpointSummary]:
    return [
        ArtifactCheckpointSummary(
            checkpoint=v.checkpoint, created_at=datetime.fromisoformat(v.created_at)
        )
        for v in artifact.checkpoints
    ]


slide_artifacts_router = APIRouter(prefix="/v1/slide-artifacts")


def _slide_artifact_repo(request: Request) -> ArtifactRepository:
    return request.app.state.slide_artifact_repo


@slide_artifacts_router.get(
    "/{artifact_id}",
    responses={404: {"model": ErrorResponse, "description": "指定されたスライドが存在しない"}},
)
def get_slide_artifact(artifact_id: UUID, request: Request) -> SlideArtifactModel:
    artifact = _slide_artifact_repo(request).get(str(artifact_id))
    if artifact is None:
        raise HTTPException(status_code=404, detail="スライドが見つかりません")
    return SlideArtifactModel(
        id=UUID(artifact.id),
        title=artifact.title,
        current_checkpoint=artifact.current_checkpoint,
        markdown=artifact.source,
        checkpoints=_checkpoint_summaries(artifact),
    )


@slide_artifacts_router.get(
    "/{artifact_id}/checkpoints/{checkpoint}",
    responses={
        404: {
            "model": ErrorResponse,
            "description": "指定されたスライドかチェックポイントが存在しない",
        }
    },
)
def get_slide_artifact_checkpoint(
    artifact_id: UUID, checkpoint: Annotated[int, Path(ge=1)], request: Request
) -> SlideArtifactCheckpointModel:
    markdown = _slide_artifact_repo(request).get_checkpoint(str(artifact_id), checkpoint)
    if markdown is None:
        raise HTTPException(status_code=404, detail="スライドのチェックポイントが見つかりません")
    return SlideArtifactCheckpointModel(checkpoint=checkpoint, markdown=markdown)


html_artifacts_router = APIRouter(prefix="/v1/html-artifacts")


def _html_artifact_repo(request: Request) -> ArtifactRepository:
    return request.app.state.html_artifact_repo


@html_artifacts_router.get(
    "/{artifact_id}",
    responses={404: {"model": ErrorResponse, "description": "指定された HTML の教材が存在しない"}},
)
def get_html_artifact(artifact_id: UUID, request: Request) -> HtmlArtifactModel:
    artifact = _html_artifact_repo(request).get(str(artifact_id))
    if artifact is None:
        raise HTTPException(status_code=404, detail="HTML の教材が見つかりません")
    return HtmlArtifactModel(
        id=UUID(artifact.id),
        title=artifact.title,
        current_checkpoint=artifact.current_checkpoint,
        html=artifact.source,
        checkpoints=_checkpoint_summaries(artifact),
    )


@html_artifacts_router.get(
    "/{artifact_id}/checkpoints/{checkpoint}",
    responses={
        404: {
            "model": ErrorResponse,
            "description": "指定された HTML の教材かチェックポイントが存在しない",
        }
    },
)
def get_html_artifact_checkpoint(
    artifact_id: UUID, checkpoint: Annotated[int, Path(ge=1)], request: Request
) -> HtmlArtifactCheckpointModel:
    html = _html_artifact_repo(request).get_checkpoint(str(artifact_id), checkpoint)
    if html is None:
        raise HTTPException(status_code=404, detail="HTML の教材のチェックポイントが見つかりません")
    return HtmlArtifactCheckpointModel(checkpoint=checkpoint, html=html)


markdown_artifacts_router = APIRouter(prefix="/v1/markdown-artifacts")


def _markdown_artifact_repo(request: Request) -> ArtifactRepository:
    return request.app.state.markdown_artifact_repo


@markdown_artifacts_router.get(
    "/{artifact_id}",
    responses={
        404: {"model": ErrorResponse, "description": "指定されたテキストの教材が存在しない"}
    },
)
def get_markdown_artifact(artifact_id: UUID, request: Request) -> MarkdownArtifactModel:
    artifact = _markdown_artifact_repo(request).get(str(artifact_id))
    if artifact is None:
        raise HTTPException(status_code=404, detail="テキストの教材が見つかりません")
    return MarkdownArtifactModel(
        id=UUID(artifact.id),
        title=artifact.title,
        current_checkpoint=artifact.current_checkpoint,
        markdown=artifact.source,
        checkpoints=_checkpoint_summaries(artifact),
    )


@markdown_artifacts_router.get(
    "/{artifact_id}/checkpoints/{checkpoint}",
    responses={
        404: {
            "model": ErrorResponse,
            "description": "指定されたテキストの教材かチェックポイントが存在しない",
        }
    },
)
def get_markdown_artifact_checkpoint(
    artifact_id: UUID, checkpoint: Annotated[int, Path(ge=1)], request: Request
) -> MarkdownArtifactCheckpointModel:
    markdown = _markdown_artifact_repo(request).get_checkpoint(str(artifact_id), checkpoint)
    if markdown is None:
        raise HTTPException(
            status_code=404, detail="テキストの教材のチェックポイントが見つかりません"
        )
    return MarkdownArtifactCheckpointModel(checkpoint=checkpoint, markdown=markdown)
