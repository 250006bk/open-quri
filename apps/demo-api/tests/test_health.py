"""GET /health エンドポイントのテスト"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_ヘルスエンドポイントが_healthy_を返す(client: AsyncClient) -> None:
    response = await client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["service"] == "quri-demo-api"
