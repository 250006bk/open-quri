"""手元のスライドの保存（教材のフォルダにチェックポイントを残す）と、読み取りの API のテスト"""

import json
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from quri_desktop_backend.slide_decks import SlideDeckRepository, slide_decks_router


@pytest.fixture
def repo(tmp_path: Path) -> SlideDeckRepository:
    return SlideDeckRepository(tmp_path / "materials")


@pytest.fixture
def client(repo: SlideDeckRepository) -> TestClient:
    app = FastAPI()
    app.state.slide_deck_repo = repo
    app.include_router(slide_decks_router)
    return TestClient(app)


def test_作ったスライドは1つ目のチェックポイントの原稿として読める(
    repo: SlideDeckRepository,
) -> None:
    deck_id = repo.create(title="第1週", markdown="## 一枚目")

    deck = repo.get(deck_id)

    assert deck is not None
    assert (deck.title, deck.current_checkpoint, deck.markdown) == ("第1週", 1, "## 一枚目")


def test_チェックポイントを足すと最新の原稿が変わり_前のチェックポイントも読める(
    repo: SlideDeckRepository,
) -> None:
    deck_id = repo.create(title="第1週", markdown="## 一枚目")

    checkpoint = repo.add_checkpoint(deck_id, markdown="## 直した一枚目")

    deck = repo.get(deck_id)
    assert checkpoint == 2
    assert deck is not None
    assert (deck.current_checkpoint, deck.markdown) == (2, "## 直した一枚目")
    assert repo.get_checkpoint(deck_id, 1) == "## 一枚目"


def test_ないスライドにチェックポイントを足そうとすると断る(repo: SlideDeckRepository) -> None:
    with pytest.raises(KeyError):
        repo.add_checkpoint("missing", markdown="## 一枚目")


def test_スライドの最新の原稿とチェックポイントの一覧を返す(
    repo: SlideDeckRepository, client: TestClient
) -> None:
    deck_id = repo.create(title="第1週", markdown="## 一枚目")
    repo.add_checkpoint(deck_id, markdown="## 直した一枚目")

    response = client.get(f"/v1/slide-decks/{deck_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["title"] == "第1週"
    assert body["current_checkpoint"] == 2
    assert body["markdown"] == "## 直した一枚目"
    assert [v["checkpoint"] for v in body["checkpoints"]] == [1, 2]


def test_前のチェックポイントの原稿を返す(repo: SlideDeckRepository, client: TestClient) -> None:
    deck_id = repo.create(title="第1週", markdown="## 一枚目")
    repo.add_checkpoint(deck_id, markdown="## 直した一枚目")

    response = client.get(f"/v1/slide-decks/{deck_id}/checkpoints/1")

    assert response.status_code == 200
    assert response.json() == {"checkpoint": 1, "markdown": "## 一枚目"}


def test_ないスライドやないチェックポイントは404を返す(
    repo: SlideDeckRepository, client: TestClient
) -> None:
    deck_id = repo.create(title="第1週", markdown="## 一枚目")

    assert client.get("/v1/slide-decks/00000000-0000-0000-0000-000000000000").status_code == 404
    assert client.get(f"/v1/slide-decks/{deck_id}/checkpoints/9").status_code == 404


def test_教材のフォルダに目録と原稿を置き_手元だけのものは公開されないようにする(
    tmp_path: Path, repo: SlideDeckRepository
) -> None:
    deck_id = repo.create(title="第1週", markdown="## 一枚目")
    repo.add_checkpoint(deck_id, markdown="## 直した一枚目")

    folder = tmp_path / "materials" / deck_id
    assert json.loads((folder / "manifest.json").read_text()) == {
        "format_version": 1,
        "kind": "slides",
        "title": "第1週",
    }
    assert (folder / "slides.md").read_text() == "## 直した一枚目"
    assert (folder / ".gitignore").read_text() == ".local/\n"
    assert (folder / ".local" / "checkpoints" / "1.md").read_text() == "## 一枚目"


def test_IDでないものを指されてもフォルダの外を読まない(
    tmp_path: Path, repo: SlideDeckRepository
) -> None:
    (tmp_path / "outside").mkdir()
    (tmp_path / "outside" / "slides.md").write_text("## 外")

    assert repo.get("../outside") is None
    assert repo.get_checkpoint("../outside", 1) is None
    with pytest.raises(KeyError):
        repo.add_checkpoint("../outside", markdown="## 書き換え")


def test_チェックポイントを足す途中で止まっても_チェックポイントの一覧と原稿は前のチェックポイントのまま揃っている(
    repo: SlideDeckRepository, monkeypatch: pytest.MonkeyPatch
) -> None:
    from quri_desktop_backend import slide_decks

    deck_id = repo.create(title="第1週", markdown="## 一枚目")
    write = slide_decks._write_atomically

    def stop_before_checkpoints_list(path: Path, text: str) -> None:
        if path.name == "checkpoints.json":
            raise OSError("止まった")
        write(path, text)

    monkeypatch.setattr(slide_decks, "_write_atomically", stop_before_checkpoints_list)
    with pytest.raises(OSError):
        repo.add_checkpoint(deck_id, markdown="## 直した一枚目")
    monkeypatch.undo()

    deck = repo.get(deck_id)
    assert deck is not None
    assert (deck.current_checkpoint, deck.markdown) == (1, "## 一枚目")
    assert [v.checkpoint for v in deck.checkpoints] == [1]
    assert repo.get_checkpoint(deck_id, 2) is None


def test_同時にチェックポイントを足しても_どちらの原稿も別のチェックポイントとして残る(
    repo: SlideDeckRepository, monkeypatch: pytest.MonkeyPatch
) -> None:
    import threading
    import time

    deck_id = repo.create(title="第1週", markdown="## 一枚目")
    read_checkpoints = SlideDeckRepository._checkpoints

    def slow_read(self: SlideDeckRepository, folder: Path) -> list:
        checkpoints = read_checkpoints(self, folder)
        time.sleep(0.05)
        return checkpoints

    monkeypatch.setattr(SlideDeckRepository, "_checkpoints", slow_read)
    threads = [
        threading.Thread(target=repo.add_checkpoint, args=(deck_id,), kwargs={"markdown": text})
        for text in ("## 甲", "## 乙")
    ]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    monkeypatch.undo()

    deck = repo.get(deck_id)
    assert deck is not None
    assert [v.checkpoint for v in deck.checkpoints] == [1, 2, 3]
    assert {repo.get_checkpoint(deck_id, 2), repo.get_checkpoint(deck_id, 3)} == {"## 甲", "## 乙"}


def test_原稿の改行の文字は_書いたとおりに読める(repo: SlideDeckRepository) -> None:
    markdown = "## 一枚目\r\n本文\r\n\r末尾"
    deck_id = repo.create(title="第1週", markdown=markdown)
    repo.add_checkpoint(deck_id, markdown=markdown + "\r\n")

    deck = repo.get(deck_id)
    assert deck is not None
    assert deck.markdown == markdown + "\r\n"
    assert repo.get_checkpoint(deck_id, 1) == markdown
