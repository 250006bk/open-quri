"""手元のスライドを教材のフォルダにチェックポイントごとに保存し、learning-app に返す（デスクトップ版だけの API）"""

import json
import os
import tempfile
import threading
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from pathlib import Path as FilePath
from typing import Annotated, Any
from uuid import UUID

from fastapi import APIRouter, HTTPException, Path, Request
from py_models.generated.desktop_models import ErrorResponse, SlideDeckCheckpointSummary
from py_models.generated.desktop_models import SlideDeck as SlideDeckModel
from py_models.generated.desktop_models import SlideDeckCheckpoint as SlideDeckCheckpointModel

FORMAT_VERSION = 1
_MANIFEST = "manifest.json"
_SLIDES = "slides.md"
_LOCAL = ".local"


@dataclass(frozen=True)
class SlideDeckCheckpoint:
    checkpoint: int
    created_at: str


@dataclass(frozen=True)
class SlideDeck:
    id: str
    title: str
    current_checkpoint: int
    markdown: str
    checkpoints: tuple[SlideDeckCheckpoint, ...]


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


class SlideDeckRepository:
    def __init__(self, root: FilePath) -> None:
        self._root = root
        root.mkdir(parents=True, exist_ok=True)
        self._locks: dict[str, threading.Lock] = {}
        self._locks_guard = threading.Lock()

    def _lock(self, deck_id: str) -> threading.Lock:
        # 一覧を読んでから書き終えるまでを教材ごとに排他し、同時に足したチェックポイントの番号がぶつからないようにする
        with self._locks_guard:
            return self._locks.setdefault(deck_id, threading.Lock())

    def _folder(self, deck_id: str) -> FilePath | None:
        # ID は UUID だけを受け付け、教材の置き場所の外を指させない
        try:
            canonical = str(uuid.UUID(deck_id))
        except ValueError:
            return None
        if canonical != deck_id:
            return None
        folder = self._root / canonical
        return folder if (folder / _MANIFEST).is_file() else None

    def _checkpoints(self, folder: FilePath) -> list[dict[str, Any]]:
        return json.loads(
            (folder / _LOCAL / "checkpoints.json").read_text(encoding="utf-8", newline="")
        )

    def _save_checkpoint(
        self, folder: FilePath, checkpoints: list[dict[str, Any]], markdown: str
    ) -> None:
        checkpoint = checkpoints[-1]["checkpoint"]
        _write_atomically(folder / _LOCAL / "checkpoints" / f"{checkpoint}.md", markdown)
        _write_atomically(folder / _SLIDES, markdown)
        # 一覧を最後に書き、一覧に載ったものだけを読む（途中で止まっても、読む側は前の状態のまま揃う）
        _write_atomically(
            folder / _LOCAL / "checkpoints.json",
            json.dumps(checkpoints, ensure_ascii=False, indent=2),
        )

    def _read_checkpoint(self, folder: FilePath, checkpoint: int) -> str:
        return (folder / _LOCAL / "checkpoints" / f"{checkpoint}.md").read_text(
            encoding="utf-8", newline=""
        )

    def create(self, *, title: str, markdown: str) -> str:
        deck_id = str(uuid.uuid4())
        folder = self._root / deck_id
        _write_atomically(folder / ".gitignore", f"{_LOCAL}/\n")
        self._save_checkpoint(folder, [{"checkpoint": 1, "created_at": _now()}], markdown)
        # 目録を最後に置く（目録のあるフォルダだけを教材として扱う）
        _write_atomically(
            folder / _MANIFEST,
            json.dumps(
                {"format_version": FORMAT_VERSION, "kind": "slides", "title": title},
                ensure_ascii=False,
                indent=2,
            ),
        )
        return deck_id

    def add_checkpoint(self, deck_id: str, *, markdown: str) -> int:
        folder = self._folder(deck_id)
        if folder is None:
            raise KeyError(deck_id)
        with self._lock(deck_id):
            checkpoints = self._checkpoints(folder)
            checkpoint = checkpoints[-1]["checkpoint"] + 1
            checkpoints.append({"checkpoint": checkpoint, "created_at": _now()})
            self._save_checkpoint(folder, checkpoints, markdown)
        return checkpoint

    def get(self, deck_id: str) -> SlideDeck | None:
        folder = self._folder(deck_id)
        if folder is None:
            return None
        manifest = json.loads((folder / _MANIFEST).read_text(encoding="utf-8", newline=""))
        checkpoints = self._checkpoints(folder)
        return SlideDeck(
            id=deck_id,
            title=manifest["title"],
            current_checkpoint=checkpoints[-1]["checkpoint"],
            # slides.md は書き出しやほかの道具で開くための写しで、API は一覧が指すチェックポイントから読む
            markdown=self._read_checkpoint(folder, checkpoints[-1]["checkpoint"]),
            checkpoints=tuple(
                SlideDeckCheckpoint(checkpoint=v["checkpoint"], created_at=v["created_at"])
                for v in checkpoints
            ),
        )

    def get_checkpoint(self, deck_id: str, checkpoint: int) -> str | None:
        folder = self._folder(deck_id)
        if folder is None or checkpoint not in {v["checkpoint"] for v in self._checkpoints(folder)}:
            return None
        return self._read_checkpoint(folder, checkpoint)


slide_decks_router = APIRouter(prefix="/v1/slide-decks")


def _repo(request: Request) -> SlideDeckRepository:
    return request.app.state.slide_deck_repo


@slide_decks_router.get(
    "/{deck_id}",
    responses={404: {"model": ErrorResponse, "description": "指定されたスライドが存在しない"}},
)
def get_slide_deck(deck_id: UUID, request: Request) -> SlideDeckModel:
    deck = _repo(request).get(str(deck_id))
    if deck is None:
        raise HTTPException(status_code=404, detail="スライドが見つかりません")
    return SlideDeckModel(
        id=UUID(deck.id),
        title=deck.title,
        current_checkpoint=deck.current_checkpoint,
        markdown=deck.markdown,
        checkpoints=[
            SlideDeckCheckpointSummary(
                checkpoint=v.checkpoint, created_at=datetime.fromisoformat(v.created_at)
            )
            for v in deck.checkpoints
        ],
    )


@slide_decks_router.get(
    "/{deck_id}/checkpoints/{checkpoint}",
    responses={
        404: {
            "model": ErrorResponse,
            "description": "指定されたスライドかチェックポイントが存在しない",
        }
    },
)
def get_slide_deck_checkpoint(
    deck_id: UUID, checkpoint: Annotated[int, Path(ge=1)], request: Request
) -> SlideDeckCheckpointModel:
    markdown = _repo(request).get_checkpoint(str(deck_id), checkpoint)
    if markdown is None:
        raise HTTPException(status_code=404, detail="スライドのチェックポイントが見つかりません")
    return SlideDeckCheckpointModel(checkpoint=checkpoint, markdown=markdown)
