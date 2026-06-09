"""クイズ API スタブのテスト"""

from httpx import AsyncClient


class TestQuizStubs:
    """クイズ API は open-quri では未実装のためスタブ応答を返す"""

    async def test_quiz_questions_GET_は422を返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nn/quiz/questions")
        assert response.status_code == 422

    async def test_quiz_sessions_POST_は422を返す(self, client: AsyncClient) -> None:
        response = await client.post(
            "/v1/courses/ml-basics/lectures/nn/quiz/sessions",
            json={"answers": []},
        )
        assert response.status_code == 422

    async def test_my_sessions_GETは空リストを返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nn/quiz/my-sessions")
        assert response.status_code == 200
        assert response.json() == []

    async def test_session_GETは404を返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/quiz/my-sessions/00000000-0000-0000-0000-000000000000")
        assert response.status_code == 404

    async def test_quiz_summary_GETは未受験状態を返す(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nn/quiz/summary")
        assert response.status_code == 200
        data = response.json()
        assert data["attempt_count"] == 0
        assert data["topic_scores"] == []
        assert data["best_score"] is None
        assert data["latest_score"] is None
