"""テキストの教材の保存（ほかの教材と同じ置き場所に、種類を分けて置く）と、読み取りの API のテスト"""

import json
from pathlib import Path

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from quri_desktop_backend.artifacts import (
    HTML,
    MARKDOWN,
    SLIDES,
    ArtifactKind,
    ArtifactRepository,
    markdown_artifacts_router,
)
from quri_desktop_backend.local_api import create_local_api

TEXT = "# 二分探索\n\n探す範囲を毎回半分にする。\n"


@pytest.fixture
def repo(tmp_path: Path) -> ArtifactRepository:
    return ArtifactRepository(tmp_path / "materials", kind=MARKDOWN)


@pytest.fixture
def client(repo: ArtifactRepository) -> TestClient:
    app = FastAPI()
    app.state.markdown_artifact_repo = repo
    app.include_router(markdown_artifacts_router)
    return TestClient(app)


def test_テキストの教材は_教材のフォルダに目録とindex_mdを置く(
    tmp_path: Path, repo: ArtifactRepository
) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    repo.add_checkpoint(artifact_id, source=TEXT + "\n## 例\n")

    folder = tmp_path / "materials" / artifact_id
    assert json.loads((folder / "manifest.json").read_text()) == {
        "format_version": 1,
        "kind": "markdown",
        "title": "二分探索",
    }
    assert (folder / "index.md").read_text() == TEXT + "\n## 例\n"
    assert (folder / ".local" / "checkpoints" / "1.md").read_text() == TEXT


@pytest.mark.parametrize("other", [SLIDES, HTML])
def test_同じ置き場所にあるスライドやHTMLの教材は_テキストの教材として見えない(
    tmp_path: Path, repo: ArtifactRepository, other: ArtifactKind
) -> None:
    mine_id = repo.create(title="テキスト", source=TEXT)
    their_id = ArtifactRepository(tmp_path / "materials", kind=other).create(
        title="ほかの種類", source="ほか"
    )

    assert [m.id for m in repo.recent()] == [mine_id]
    assert repo.get(their_id) is None
    with pytest.raises(KeyError):
        repo.add_checkpoint(their_id, source="書き換え")


def test_テキストの教材の最新の原稿とチェックポイントの一覧を返す(
    repo: ArtifactRepository, client: TestClient
) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    repo.add_checkpoint(artifact_id, source=TEXT + "\n## 例\n")

    response = client.get(f"/v1/markdown-artifacts/{artifact_id}")

    assert response.status_code == 200
    body = response.json()
    assert body["id"] == artifact_id
    assert body["title"] == "二分探索"
    assert body["current_checkpoint"] == 2
    assert body["markdown"] == TEXT + "\n## 例\n"
    assert [v["checkpoint"] for v in body["checkpoints"]] == [1, 2]


def test_テキストの教材の前のチェックポイントの原稿を返す(
    repo: ArtifactRepository, client: TestClient
) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    repo.add_checkpoint(artifact_id, source=TEXT + "\n## 例\n")

    response = client.get(f"/v1/markdown-artifacts/{artifact_id}/checkpoints/1")

    assert response.status_code == 200
    assert response.json() == {"checkpoint": 1, "markdown": TEXT}


def test_ないテキストの教材やないチェックポイントやHTMLの教材のIDは404を返す(
    tmp_path: Path, repo: ArtifactRepository, client: TestClient
) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    html_id = ArtifactRepository(tmp_path / "materials", kind=HTML).create(
        title="押す", source="<button>押す</button>"
    )

    missing = client.get("/v1/markdown-artifacts/00000000-0000-0000-0000-000000000000")
    missing_checkpoint = client.get(f"/v1/markdown-artifacts/{artifact_id}/checkpoints/9")
    html = client.get(f"/v1/markdown-artifacts/{html_id}")

    assert (missing.status_code, missing.json()["detail"]) == (
        404,
        "テキストの教材が見つかりません",
    )
    assert (missing_checkpoint.status_code, missing_checkpoint.json()["detail"]) == (
        404,
        "テキストの教材のチェックポイントが見つかりません",
    )
    assert html.status_code == 404


def test_手元のAPIでは_テキストの教材をほかの教材と同じ置き場所から読める(tmp_path: Path) -> None:
    async def cloud_get(_path: str) -> None:
        return None

    async def check(_source: str) -> dict:
        return {}

    app = create_local_api(
        data_dir=tmp_path, cloud_get=cloud_get, slide_check=check, html_check=check
    )
    artifact_id = app.state.markdown_artifact_repo.create(title="二分探索", source=TEXT)

    response = TestClient(app).get(f"/v1/markdown-artifacts/{artifact_id}")

    assert response.json()["markdown"] == TEXT
    assert (tmp_path / "materials" / artifact_id / "index.md").read_text() == TEXT
    assert app.state.html_artifact_repo.recent() == []
