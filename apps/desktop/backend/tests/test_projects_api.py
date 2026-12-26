"""プロジェクトの一覧・詳細と、プロジェクトの中に会話を作る API のテスト"""

import json
from collections.abc import AsyncIterator
from contextlib import closing
from pathlib import Path
from sqlite3 import IntegrityError
from typing import Any
from unittest.mock import ANY
from uuid import uuid4

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from pydantic_ai.messages import ModelMessage, ToolReturnPart
from pydantic_ai.models import Model
from pydantic_ai.models.function import AgentInfo, DeltaToolCall, FunctionModel

from quri_desktop_backend import local_api
from quri_desktop_backend.local_files.folders import LocalFolders
from quri_desktop_backend.storage.database import open_database

CONTENT = {
    "title": "短歌の生成",
    "goal": "短歌を 10 首作る",
    "description": "## 学習の背景\n\n- 線形代数は履修済み",
}


async def _model(
    messages: list[ModelMessage], _info: AgentInfo
) -> AsyncIterator[str | dict[int, DeltaToolCall]]:
    """「テーマは」で始まる質問ではプロジェクトを提案し、ほかの質問では read_project の結果をそのまま答える

    提案の後に「確かめて」と頼まれていれば、read_project も使う。
    """
    last = messages[-1].parts[-1]
    if isinstance(last, ToolReturnPart) and last.tool_name == "propose_project":
        question = str(getattr(messages[-3].parts[-1], "content", ""))
        if question.endswith("確かめて"):
            yield {0: DeltaToolCall(name="read_project", json_args="{}")}
        else:
            yield str(last.content)
    elif isinstance(last, ToolReturnPart):
        yield str(last.content)
    elif str(getattr(last, "content", "")).startswith("テーマは"):
        yield {0: DeltaToolCall(name="propose_project", json_args=json.dumps(CONTENT))}
    else:
        yield {0: DeltaToolCall(name="read_project", json_args="{}")}


async def _no_cloud(_path: str) -> dict[str, Any] | None:
    return None


async def _no_check(_source: str) -> dict[str, Any]:
    return {}


async def _current_model() -> Model:
    return FunctionModel(stream_function=_model)


async def _ignore_failure(_model: Model, _error: Exception) -> None:
    return None


def _client(tmp_path: Path) -> AsyncClient:
    app: FastAPI = local_api.create_local_api(
        data_dir=tmp_path / "local-api",
        current_model=_current_model,
        on_answer_failure=_ignore_failure,
        cloud_get=_no_cloud,
        slide_check=_no_check,
        html_check=_no_check,
        local_folders=LocalFolders(tmp_path / "local-folders.json"),
    )
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://quri")


@pytest.fixture
async def client(tmp_path: Path) -> AsyncIterator[AsyncClient]:
    async with _client(tmp_path) as client:
        yield client


async def _ask(
    client: AsyncClient, message: str, thread_id: str | None = None, **options: Any
) -> str:
    body = {"message": message, "request_token": str(uuid4()), **options}
    response = await client.post(
        "/v1/chat", json=body if thread_id is None else {**body, "thread_id": thread_id}
    )
    assert response.status_code == 200
    return response.text


async def _last_answer(client: AsyncClient, thread_id: str) -> str:
    thread = (await client.get(f"/v1/threads/{thread_id}")).json()
    return thread["messages"][-1]["content"]


async def _propose(client: AsyncClient) -> str:
    """新しい会話で取り組みたいことを話し、AI の出した提案の ID を返す"""
    await _ask(client, "テーマは短歌の生成です")
    threads = (await client.get("/v1/threads")).json()["threads"]
    return json.loads(await _last_answer(client, threads[0]["id"]))["proposal_id"]


async def _create_project(client: AsyncClient) -> None:
    """新しい会話で出た提案を受け入れる"""
    accepted = await client.post(
        f"/v1/project-proposals/{await _propose(client)}/accept", json=CONTENT
    )
    assert accepted.status_code == 200


async def test_提案を受け入れるまで_プロジェクトはできない(client: AsyncClient) -> None:
    proposal_id = await _propose(client)

    assert (await client.get(f"/v1/project-proposals/{proposal_id}")).json() == {
        "id": proposal_id,
        **CONTENT,
        "status": "open",
    }
    assert (await client.get("/v1/projects")).json() == {"items": []}


async def test_提案を受け入れると_その会話の入ったプロジェクトができる(
    client: AsyncClient,
) -> None:
    proposal_id = await _propose(client)
    accept = f"/v1/project-proposals/{proposal_id}/accept"

    accepted = (await client.post(accept, json=CONTENT)).json()

    [item] = (await client.get("/v1/projects")).json()["items"]
    [thread] = (await client.get("/v1/threads")).json()["threads"]
    assert accepted == {
        "id": proposal_id,
        **CONTENT,
        "status": "accepted",
        "project_id": item["id"],
    }
    assert (await client.get(f"/v1/projects/{item['id']}")).json() == {
        "id": item["id"],
        **CONTENT,
        "threads": [{"id": thread["id"], "title": "テーマは短歌の生成です"}],
    }
    # 続けて押しても、2 つ目は作らない
    assert (await client.post(accept, json=CONTENT)).json() == accepted
    assert len((await client.get("/v1/projects")).json()["items"]) == 1


async def test_見送った提案は_再起動した後も見送ったままで_後から受け入れられる(
    tmp_path: Path,
) -> None:
    async with _client(tmp_path) as client:
        proposal = f"/v1/project-proposals/{await _propose(client)}"
        dismissed = await client.post(f"{proposal}/dismiss")
        assert (dismissed.status_code, dismissed.json()["status"]) == (200, "dismissed")

    async with _client(tmp_path) as client:
        assert (await client.get(proposal)).json() == dismissed.json()
        assert (await client.get("/v1/projects")).json() == {"items": []}

        assert (await client.post(f"{proposal}/accept", json=CONTENT)).json()[
            "status"
        ] == "accepted"
        assert len((await client.get("/v1/projects")).json()["items"]) == 1


async def test_同じ会話の提案は_どれか1つだけ受け入れられる(client: AsyncClient) -> None:
    first = f"/v1/project-proposals/{await _propose(client)}"
    [thread] = (await client.get("/v1/threads")).json()["threads"]
    await _ask(client, "テーマは短歌の生成です", thread["id"])
    second_id = json.loads(await _last_answer(client, thread["id"]))["proposal_id"]
    second = f"/v1/project-proposals/{second_id}"

    # 質問を編集した回答が失敗すると、前の提案だけが見える枝に戻る
    assert (await client.get(first)).json()["status"] == "open"
    assert (await client.post(f"{first}/accept", json=CONTENT)).status_code == 200

    assert (await client.get(second)).json()["status"] == "closed"
    assert (await client.post(f"{second}/accept", json=CONTENT)).status_code == 409
    assert (await client.post(f"{second}/dismiss")).status_code == 409
    assert len((await client.get("/v1/projects")).json()["items"]) == 1


async def test_書き換えて受け入れると_書き換えた内容で作り_AIもその内容を読む(
    client: AsyncClient,
) -> None:
    proposal = f"/v1/project-proposals/{await _propose(client)}"

    accepted = await client.post(
        f"{proposal}/accept",
        json={
            "title": " 俳句の生成 ",
            "goal": "俳句を 5 句作る\n",
            "description": "\n## 期限\n\n1 か月",
        },
    )

    edited = {
        "title": "俳句の生成",
        "goal": "俳句を 5 句作る",
        "description": "## 期限\n\n1 か月",
    }
    assert accepted.json() == (await client.get(proposal)).json()
    assert {key: accepted.json()[key] for key in edited} == edited
    project = (await client.get(f"/v1/projects/{accepted.json()['project_id']}")).json()
    assert {key: project[key] for key in edited} == edited
    [thread] = (await client.get("/v1/threads")).json()["threads"]
    await _ask(client, "教材を作って", thread["id"])
    assert json.loads(await _last_answer(client, thread["id"])) == {
        "status": "found",
        **edited,
        "description_revision": ANY,
    }


async def test_改行を含むタイトルで受け入れても_一行のタイトルで作る(client: AsyncClient) -> None:
    proposal = f"/v1/project-proposals/{await _propose(client)}"

    accepted = await client.post(f"{proposal}/accept", json={**CONTENT, "title": "俳句の\n生成"})

    assert accepted.json()["title"] == "俳句の 生成"


@pytest.mark.parametrize("empty", [None, " \n"])
async def test_ゴールと説明を空にして受け入れると_ないものとして作る(
    client: AsyncClient, empty: str | None
) -> None:
    proposal = f"/v1/project-proposals/{await _propose(client)}"

    accepted = await client.post(
        f"{proposal}/accept", json={"title": "短歌", "goal": empty, "description": empty}
    )

    assert (accepted.json()["goal"], accepted.json()["description"]) == (None, None)


@pytest.mark.parametrize(
    "content",
    [
        None,
        {"title": "短歌", "goal": None},
        {"title": "", "goal": None, "description": None},
        {"title": " \n", "goal": None, "description": None},
        {"title": "あ" * 101, "goal": None, "description": None},
        {"title": "短歌", "goal": "あ" * 501, "description": None},
        {"title": "短歌", "goal": None, "description": "あ" * 2001},
    ],
)
async def test_使えない内容では_422を返しプロジェクトを作らない(
    client: AsyncClient, content: dict[str, str | None] | None
) -> None:
    proposal = f"/v1/project-proposals/{await _propose(client)}"

    assert (await client.post(f"{proposal}/accept", json=content)).status_code == 422

    assert (await client.get(proposal)).json()["status"] == "open"
    assert (await client.get("/v1/projects")).json() == {"items": []}


async def test_AIには_表示中の版に出ている提案だけが返事待ちと伝わる(client: AsyncClient) -> None:
    await _ask(client, "教材を作って")
    [thread] = (await client.get("/v1/threads")).json()["threads"]
    thread_id = thread["id"]
    original = (await client.get(f"/v1/threads/{thread_id}")).json()["current_leaf_sequence_id"]
    await _ask(client, "テーマは短歌の生成です", thread_id, parent={"type": "root"})
    proposed = json.loads(await _last_answer(client, thread_id))
    edited = (await client.get(f"/v1/threads/{thread_id}")).json()["current_leaf_sequence_id"]

    async def proposal_for_ai() -> dict[str, str | None] | None:
        await _ask(client, "続けて", thread_id)
        return json.loads(await _last_answer(client, thread_id))["proposal"]

    assert await proposal_for_ai() == {"status": "open", **CONTENT}

    await client.put(f"/v1/threads/{thread_id}/sequences/{original}/active")
    assert await proposal_for_ai() is None

    await client.put(f"/v1/threads/{thread_id}/sequences/{edited}/active")
    assert await proposal_for_ai() == {"status": "open", **CONTENT}

    # 見送ったことは、版によらず会話全体に効く
    await client.post(f"/v1/project-proposals/{proposed['proposal_id']}/dismiss")
    await client.put(f"/v1/threads/{thread_id}/sequences/{original}/active")
    assert await proposal_for_ai() == {"status": "dismissed", **CONTENT}


async def test_AIは_同じ回答の中で出した提案も_返事待ちと分かる(client: AsyncClient) -> None:
    await _ask(client, "テーマは短歌の生成です。出したら確かめて")

    [thread] = (await client.get("/v1/threads")).json()["threads"]
    assert json.loads(await _last_answer(client, thread["id"]))["proposal"] == {
        "status": "open",
        **CONTENT,
    }


async def test_受け入れた提案は_見送れない(client: AsyncClient) -> None:
    proposal = f"/v1/project-proposals/{await _propose(client)}"
    await client.post(f"{proposal}/accept", json=CONTENT)

    assert (await client.post(f"{proposal}/dismiss")).status_code == 409
    assert (await client.get(proposal)).json()["status"] == "accepted"


async def test_ない提案は_404を返す(client: AsyncClient) -> None:
    missing = f"/v1/project-proposals/{uuid4()}"

    assert (await client.get(missing)).status_code == 404
    assert (await client.post(f"{missing}/accept", json=CONTENT)).status_code == 404
    assert (await client.post(f"{missing}/dismiss")).status_code == 404


async def test_プロジェクトの中に作った会話で_再起動した後もAIがプロジェクトの内容を読める(
    tmp_path: Path,
) -> None:
    async with _client(tmp_path) as client:
        await _create_project(client)

    async with _client(tmp_path) as client:
        [item] = (await client.get("/v1/projects")).json()["items"]
        created = await client.post(
            f"/v1/projects/{item['id']}/threads", json={"message": "教材を作って"}
        )
        assert created.status_code == 201
        thread_id = created.json()["id"]
        await _ask(client, "教材を作って", thread_id)

        assert json.loads(await _last_answer(client, thread_id)) == {
            "status": "found",
            **CONTENT,
            "description_revision": ANY,
        }
        project = (await client.get(f"/v1/projects/{item['id']}")).json()
        # 新しく話した会話を先に並べる
        assert [thread["title"] for thread in project["threads"]] == [
            "教材を作って",
            "テーマは短歌の生成です",
        ]


async def test_プロジェクトの外の会話では_AIはプロジェクトの内容を読めない(
    client: AsyncClient,
) -> None:
    await _create_project(client)
    await _ask(client, "教材を作って")

    outside = (await client.get("/v1/threads")).json()["threads"][0]
    assert outside["title"] == "教材を作って"
    assert json.loads(await _last_answer(client, outside["id"])) == {
        "status": "no_project",
        "proposal": None,
    }


async def test_新しく作ったプロジェクトを先に並べる(client: AsyncClient) -> None:
    await _create_project(client)
    await _create_project(client)

    items = (await client.get("/v1/projects")).json()["items"]
    threads = (await client.get("/v1/threads")).json()["threads"]
    newest = (await client.get(f"/v1/projects/{items[0]['id']}")).json()
    assert len(items) == 2
    assert newest["threads"][0]["id"] == threads[0]["id"]


async def test_ないプロジェクトは_404を返し会話を作らない(client: AsyncClient) -> None:
    missing = f"/v1/projects/{uuid4()}"

    assert (await client.get(missing)).status_code == 404
    response = await client.post(f"{missing}/threads", json={"message": "教材を作って"})

    assert response.status_code == 404
    assert (await client.get("/v1/threads")).json()["threads"] == []


@pytest.mark.parametrize("message", ["", "あ" * 10_001])
async def test_チャットで送れない長さの質問では_会話を作らない(
    client: AsyncClient, message: str
) -> None:
    await _create_project(client)
    [item] = (await client.get("/v1/projects")).json()["items"]

    response = await client.post(f"/v1/projects/{item['id']}/threads", json={"message": message})

    assert response.status_code == 422
    assert len((await client.get("/v1/threads")).json()["threads"]) == 1


async def test_プロジェクトに入れられなければ_会話も残さない(
    client: AsyncClient, tmp_path: Path
) -> None:
    await _create_project(client)
    [item] = (await client.get("/v1/projects")).json()["items"]
    with closing(open_database(tmp_path / "local-api" / "db.sqlite")) as conn, conn:
        conn.execute(
            "CREATE TRIGGER refuse_joining BEFORE UPDATE OF project_id ON threads "
            "BEGIN SELECT RAISE(ABORT, 'refused'); END"
        )
        conn.execute(
            "CREATE TRIGGER refuse_creating BEFORE INSERT ON threads "
            "WHEN NEW.project_id IS NOT NULL BEGIN SELECT RAISE(ABORT, 'refused'); END"
        )

    with pytest.raises(IntegrityError):
        await client.post(f"/v1/projects/{item['id']}/threads", json={"message": "教材を作って"})

    assert len((await client.get("/v1/threads")).json()["threads"]) == 1
