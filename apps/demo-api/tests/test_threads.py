"""スレッド API エンドポイントのテスト"""

from httpx import AsyncClient


class TestListThreads:
    """GET /v1/threads"""

    async def test_スレッドが空のときは空リストを返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/threads")
        assert response.status_code == 200
        data = response.json()
        assert data["threads"] == []

    async def test_チャット後はスレッドが返る(self, client: AsyncClient) -> None:
        # チャットでスレッドを作成する
        await client.post(
            "/v1/chat",
            json={"message": "テスト", "request_token": "550e8400-e29b-41d4-a716-446655440000"},
        )
        response = await client.get("/v1/threads")
        assert response.status_code == 200
        data = response.json()
        assert len(data["threads"]) == 1
        thread = data["threads"][0]
        assert "id" in thread
        assert "title" in thread
        assert "message_count" in thread
        assert "last_message_at" in thread

    async def test_limitを指定すると件数が絞られる(self, client: AsyncClient) -> None:
        for i in range(3):
            await client.post(
                "/v1/chat",
                json={
                    "message": f"テスト{i}",
                    "request_token": f"550e8400-e29b-41d4-a716-44665544000{i}",
                },
            )

        response = await client.get("/v1/threads", params={"limit": 2})

        assert response.status_code == 200
        assert len(response.json()["threads"]) == 2

    async def test_limit0は422を返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/threads", params={"limit": 0})
        assert response.status_code == 422


class TestGetThread:
    """GET /v1/threads/{thread_id}"""

    async def test_存在しないスレッドは404を返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/threads/00000000-0000-0000-0000-000000000000")
        assert response.status_code == 404

    async def test_チャット後はスレッドの詳細が返る(self, client: AsyncClient) -> None:
        # チャットでスレッドを作成する
        sse_response = await client.post(
            "/v1/chat",
            json={"message": "テスト質問", "request_token": "550e8400-e29b-41d4-a716-446655440000"},
        )
        assert sse_response.status_code == 200

        # SSE から thread_id を取得する
        from tests.conftest import parse_sse_events

        events = parse_sse_events(sse_response.text)
        data_thread_event = next(e for e in events if e.get("type") == "data-thread")
        thread_id = data_thread_event["data"]["threadId"]

        # スレッド詳細を取得する
        response = await client.get(f"/v1/threads/{thread_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == thread_id
        assert "messages" in data
        assert len(data["messages"]) == 2  # user + assistant
        roles = [m["role"] for m in data["messages"]]
        assert "user" in roles
        assert "assistant" in roles


class TestPatchThread:
    """PATCH /v1/threads/{thread_id}"""

    async def test_存在しないスレッドのPATCHは404を返す(self, client: AsyncClient) -> None:
        response = await client.patch(
            "/v1/threads/00000000-0000-0000-0000-000000000000",
            json={"scope": None},
        )
        assert response.status_code == 404

    async def test_スコープを変更できる(self, client: AsyncClient) -> None:
        # チャットでスレッドを作成する
        sse_response = await client.post(
            "/v1/chat",
            json={
                "message": "スコープテスト",
                "request_token": "550e8400-e29b-41d4-a716-446655440001",
            },
        )
        from tests.conftest import parse_sse_events

        events = parse_sse_events(sse_response.text)
        data_thread_event = next(e for e in events if e.get("type") == "data-thread")
        thread_id = data_thread_event["data"]["threadId"]

        # スコープを設定する
        patch_response = await client.patch(
            f"/v1/threads/{thread_id}",
            json={"scope": {"type": "course", "course_slug": "ml-basics"}},
        )
        assert patch_response.status_code == 204
