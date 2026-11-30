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


def test_同じ返事の中で保存し直すと_チェックポイントを増やさずにそのチェックポイントを書き換える(
    repo: SlideDeckRepository,
) -> None:
    deck_id = repo.create(title="第1週", markdown="## 最初", run_id="run-1")

    first = repo.add_checkpoint(deck_id, markdown="## 直した", run_id="run-2")
    second = repo.add_checkpoint(deck_id, markdown="## もう一度直した", run_id="run-2")
    third = repo.add_checkpoint(deck_id, markdown="## 次の返事で直した", run_id="run-3")

    assert (first, second, third) == (2, 2, 3)
    assert repo.get_checkpoint(deck_id, 2) == "## もう一度直した"
    assert repo.get_checkpoint(deck_id, 1) == "## 最初"


def test_一覧は新しく作った_直した順に返す(repo: SlideDeckRepository) -> None:
    first = repo.create(title="第1週", markdown="## 一")
    second = repo.create(title="第2週", markdown="## 二")
    repo.add_checkpoint(first, markdown="## 一（直した）")

    assert [(d.id, d.title, d.current_checkpoint) for d in repo.recent()] == [
        (first, "第1週", 2),
        (second, "第2週", 1),
    ]


def test_読んでいる途中に同じ返事のチェックポイントを書き換えても_読む側は失敗しない(
    repo: SlideDeckRepository, monkeypatch: pytest.MonkeyPatch
) -> None:
    import threading
    import time

    deck_id = repo.create(title="第1週", markdown="## 最初", run_id="run-1")
    repo.add_checkpoint(deck_id, markdown="## 一度目", run_id="run-2")
    read_checkpoints = SlideDeckRepository._checkpoints
    reading = threading.Event()

    def slow_read(self: SlideDeckRepository, folder: Path) -> list:
        checkpoints = read_checkpoints(self, folder)
        if threading.current_thread().name == "reader":
            reading.set()
            time.sleep(0.05)
        return checkpoints

    monkeypatch.setattr(SlideDeckRepository, "_checkpoints", slow_read)
    results: list = []
    reader = threading.Thread(target=lambda: results.append(repo.get(deck_id)), name="reader")
    reader.start()
    reading.wait()
    repo.add_checkpoint(deck_id, markdown="## 二度目", run_id="run-2")
    reader.join()

    assert results[0] is not None
    assert results[0].markdown in {"## 一度目", "## 二度目"}
