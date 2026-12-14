"""Host ヘッダーの検証のテスト（DNS rebinding 対策）"""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
@pytest.mark.parametrize("host", ["localhost:8001", "127.0.0.1:8001", "testserver"])
async def test_ループバックと_PUBLIC_BASE_URL_のホストは受け付ける(
    client: AsyncClient, host: str
) -> None:
    response = await client.get("/health", headers={"Host": host})
    assert response.status_code == 200


@pytest.mark.asyncio
async def test_それ以外のホストは_400_で拒否する(client: AsyncClient) -> None:
    response = await client.get("/health", headers={"Host": "attacker.example"})
    assert response.status_code == 400
