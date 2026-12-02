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
        # リファレンス実装はクイズ出題機能を持たないため常に無効
        assert data["quiz_disabled"] is True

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
            assert item["revision_date_display_enabled"] is False

    async def test_存在しない講義は404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/nonexistent/materials")
        assert response.status_code == 404

    async def test_ノートブック教材一覧にgoogle_drive_file_idが含まれる(
        self, client: AsyncClient
    ) -> None:
        # manifest で NN 講義ノートに google_drive_file_id を付与済み
        response = await client.get("/v1/courses/ml-basics/lectures/nn/materials")
        assert response.status_code == 200
        nn = next(m for m in response.json() if m["title"] == "NN 講義ノート")
        assert nn["google_drive_file_id"] == "1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU"

    async def test_google_drive_file_idを持たない教材はnullで返る(
        self, client: AsyncClient
    ) -> None:
        response = await client.get("/v1/courses/ml-basics/lectures/cv/materials")
        assert response.status_code == 200
        cnn = next(m for m in response.json() if m["title"] == "CNN 講義ノート")
        assert cnn["google_drive_file_id"] is None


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
        assert data["revision_date_display_enabled"] is False

    async def test_教材詳細にgoogle_drive_file_idとfile_typeが含まれる(
        self, client: AsyncClient
    ) -> None:
        # NN 講義ノート（google_drive_file_id 付き）の ID を一覧から取得する
        list_response = await client.get("/v1/courses/ml-basics/lectures/nn/materials")
        nn = next(m for m in list_response.json() if m["title"] == "NN 講義ノート")

        response = await client.get(f"/v1/materials/{nn['id']}")
        assert response.status_code == 200
        data = response.json()
        assert data["google_drive_file_id"] == "1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU"
        # #16 で MaterialDetail に追加された file_type も file_name から導出して返す
        assert data["file_type"] == "txt"

    async def test_存在しない教材は404になる(self, client: AsyncClient) -> None:
        response = await client.get("/v1/materials/00000000-0000-0000-0000-000000000000")
        assert response.status_code == 404
