"""カタログ系エンドポイントのテスト"""

from httpx import AsyncClient


class TestGetUsersCourses:
    """GET /v1/users/me/courses"""

    async def test_受講中コース一覧が返る(self, client: AsyncClient) -> None:
        response = await client.get("/v1/users/me/courses")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) == 2  # ml-basics, stats
        slugs = {c["slug"] for c in data}
        assert "ml-basics" in slugs
        assert "stats" in slugs

    async def test_コースに講義リストが含まれる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/users/me/courses")
        data = response.json()
        ml = next(c for c in data if c["slug"] == "ml-basics")
        assert "lectures" in ml
        lecture_slugs = {lec["slug"] for lec in ml["lectures"]}
        assert "nn" in lecture_slugs
        assert "cv" in lecture_slugs


class TestGetCourse:
    """GET /v1/courses/{course_slug}"""

    async def test_存在するコースが返る(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics")
        assert response.status_code == 200
        data = response.json()
        assert data["slug"] == "ml-basics"
        assert data["title"] == "機械学習入門"

    async def test_存在しないコースは404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/nonexistent")
        assert response.status_code == 404


class TestListLectures:
    """GET /v1/courses/{course_slug}/lectures"""

    async def test_講義一覧が返る(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        slugs = {lec["slug"] for lec in data}
        assert "nn" in slugs
        assert "cv" in slugs

    async def test_存在しないコースは404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/nonexistent/lectures")
        assert response.status_code == 404


class TestGetLecture:
    """GET /v1/courses/{course_slug}/lectures/{lecture_slug}"""

    async def test_講義詳細が返る(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nn")
        assert response.status_code == 200
        data = response.json()
        assert data["slug"] == "nn"
        assert data["title"] == "ニューラルネットワーク"

    async def test_存在しない講義は404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nonexistent")
        assert response.status_code == 404


class TestListCourseMaterials:
    """GET /v1/courses/{course_slug}/materials"""

    async def test_コースの教材一覧が返る(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/materials")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1

    async def test_存在しないコースは404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/nonexistent/materials")
        assert response.status_code == 404


class TestListLectureMaterials:
    """GET /v1/courses/{course_slug}/lectures/{lecture_slug}/materials"""

    async def test_講義の教材一覧が返る(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nn/materials")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1
        for item in data:
            assert "id" in item
            assert "title" in item

    async def test_存在しない講義は404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nonexistent/materials")
        assert response.status_code == 404


class TestGetMaterial:
    """GET /v1/materials/{material_id}"""

    async def test_存在する教材が返る(self, client: AsyncClient) -> None:
        # まず教材一覧から ID を取得する
        list_response = await client.get("/v1/courses/ml-basics/lectures/nn/materials")
        materials = list_response.json()
        assert len(materials) >= 1
        material_id = materials[0]["id"]

        response = await client.get(f"/v1/materials/{material_id}")
        assert response.status_code == 200
        data = response.json()
        assert data["id"] == material_id
        assert "content_url" in data
        assert "http://testserver/static/materials/" in data["content_url"]

    async def test_存在しない教材は404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/materials/00000000-0000-0000-0000-000000000000")
        assert response.status_code == 404
