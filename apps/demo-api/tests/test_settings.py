"""ユーザー設定 API のテスト"""

from httpx import AsyncClient


class TestGetUserSettings:
    """GET /v1/users/me/settings"""

    async def test_デフォルトのdisplay_localeはjaである(self, client: AsyncClient) -> None:
        response = await client.get("/v1/users/me/settings")
        assert response.status_code == 200
        data = response.json()
        assert data["display_locale"] == "ja"


class TestPatchUserSettings:
    """PATCH /v1/users/me/settings"""

    async def test_display_localeを変更できる(self, client: AsyncClient) -> None:
        response = await client.patch("/v1/users/me/settings", json={"display_locale": "en"})
        assert response.status_code == 204

    async def test_変更後にGETするとenになる(self, client: AsyncClient) -> None:
        await client.patch("/v1/users/me/settings", json={"display_locale": "en"})
        response = await client.get("/v1/users/me/settings")
        assert response.status_code == 200
        assert response.json()["display_locale"] == "en"

    async def test_jaに戻せる(self, client: AsyncClient) -> None:
        await client.patch("/v1/users/me/settings", json={"display_locale": "en"})
        await client.patch("/v1/users/me/settings", json={"display_locale": "ja"})
        response = await client.get("/v1/users/me/settings")
        assert response.json()["display_locale"] == "ja"


class TestPutUsersMe:
    """PUT /v1/users/me"""

    async def test_200とexternal_idが返る(self, client: AsyncClient) -> None:
        response = await client.put("/v1/users/me")
        assert response.status_code == 200
        assert response.json() == {"external_id": "00000000-0000-0000-0000-000000000001"}

    async def test_冪等である(self, client: AsyncClient) -> None:
        r1 = await client.put("/v1/users/me")
        r2 = await client.put("/v1/users/me")
        assert r1.status_code == 200
        assert r2.status_code == 200
        assert r1.json() == r2.json()
