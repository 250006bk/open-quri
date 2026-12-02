"""HTML の教材の保存（スライドと同じ教材の置き場所に、種類を分けて置く）と、読み取りの API のテスト"""

import json
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from quri_desktop_backend.artifacts import (
    HTML,
    SLIDES,
    ArtifactKind,
    ArtifactRepository,
    html_artifacts_router,
)
from quri_desktop_backend.local_api import create_local_api

PAGE = '<!doctype html>\n<html lang="ja">\n<body><button>押す</button></body>\n</html>\n'


@pytest.fixture
def repo(tmp_path: Path) -> ArtifactRepository:
    return ArtifactRepository(tmp_path / "materials", kind=HTML)


@pytest.fixture
def client(repo: ArtifactRepository) -> TestClient:
    app = FastAPI()
    app.state.html_artifact_repo = repo
    app.include_router(html_artifacts_router)
    return TestClient(app)


def test_HTMLの教材は_教材のフォルダに目録とindex_htmlを置く(
    tmp_path: Path, repo: ArtifactRepository
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    repo.add_checkpoint(artifact_id, source=PAGE.replace("押す", "もう一度"))

    folder = tmp_path / "materials" / artifact_id
    assert json.loads((folder / "manifest.json").read_text()) == {
        "format_version": 1,
        "kind": "html",
        "title": "二分探索",
    }
    assert (folder / "index.html").read_text() == PAGE.replace("押す", "もう一度")
    assert (folder / ".gitignore").read_text() == ".local/\n"
    assert (folder / ".local" / "checkpoints" / "1.html").read_text() == PAGE
    assert not (folder / "slides.md").exists()


@pytest.mark.parametrize(("own", "other"), [(SLIDES, HTML), (HTML, SLIDES)])
def test_同じ置き場所にあるほかの種類の教材は_一覧にも読み書きにも出てこない(
    tmp_path: Path, own: ArtifactKind, other: ArtifactKind
) -> None:
    mine = ArtifactRepository(tmp_path / "materials", kind=own)
    theirs = ArtifactRepository(tmp_path / "materials", kind=other)
    mine_id = mine.create(title="自分の種類", source="自分")
    their_id = theirs.create(title="ほかの種類", source="ほか")

    assert [m.id for m in mine.recent()] == [mine_id]
    assert mine.get(their_id) is None
    assert mine.get_checkpoint(their_id, 1) is None
    with pytest.raises(KeyError):
        mine.add_checkpoint(their_id, source="書き換え")
    assert theirs.get(their_id).source == "ほか"


def test_HTMLの教材の最新の原稿とチェックポイントの一覧を返す(
    repo: ArtifactRepository, client: TestClient
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    repo.add_checkpoint(artifact_id, source=PAGE + "<!-- 直した -->\n")

    response = client.get(f"/v1/html-artifacts/{artifact_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == artifact_id
    assert body["title"] == "二分探索"
    assert body["current_checkpoint"] == 2
    assert body["html"] == PAGE + "<!-- 直した -->\n"
    assert [v["checkpoint"] for v in body["checkpoints"]] == [1, 2]


def test_HTMLの教材の前のチェックポイントの原稿を返す(
    repo: ArtifactRepository, client: TestClient
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    repo.add_checkpoint(artifact_id, source=PAGE + "<!-- 直した -->\n")

    response = client.get(f"/v1/html-artifacts/{artifact_id}/checkpoints/1")

    assert response.status_code == 200
    assert response.json() == {"checkpoint": 1, "html": PAGE}


def test_ないHTMLの教材やないチェックポイントやスライドのIDは404を返す(
    tmp_path: Path, repo: ArtifactRepository, client: TestClient
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    slide_id = ArtifactRepository(tmp_path / "materials", kind=SLIDES).create(
        title="第1週", source="## 一枚目"
    )

    missing = client.get("/v1/html-artifacts/00000000-0000-0000-0000-000000000000")
    missing_checkpoint = client.get(f"/v1/html-artifacts/{artifact_id}/checkpoints/9")
    slide = client.get(f"/v1/html-artifacts/{slide_id}")

    assert (missing.status_code, missing.json()["detail"]) == (
        404,
        "HTML の教材が見つかりません",
    )
    assert (missing_checkpoint.status_code, missing_checkpoint.json()["detail"]) == (
        404,
        "HTML の教材のチェックポイントが見つかりません",
    )
    assert slide.status_code == 404


def test_手元のAPIでは_HTMLの教材をスライドと同じ置き場所から読める(tmp_path: Path) -> None:
    async def cloud_get(_path: str) -> None:
        return None

    async def check(_source: str) -> dict:
        return {}

    app = create_local_api(
        data_dir=tmp_path, cloud_get=cloud_get, slide_check=check, html_check=check
    )
    artifact_id = app.state.html_artifact_repo.create(title="二分探索", source=PAGE)

    response = TestClient(app).get(f"/v1/html-artifacts/{artifact_id}")

    assert response.json()["html"] == PAGE
    assert (tmp_path / "materials" / artifact_id / "index.html").read_text() == PAGE
    assert app.state.slide_artifact_repo.recent() == []
