"""ユーザー管理 API ルート"""

from fastapi import APIRouter, Response, status
from py_models import CourseWithLectures, DisplayLocale, UpdateUserSettingsRequest, UserSettings

from src.presentation.rest.dependencies import CatalogServiceDep, ThreadRepoDep

router = APIRouter(prefix="/v1/users", tags=["users"])


@router.put("/me", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def ensure_current_user() -> Response:
    """現在のユーザーの存在を保証する（open-quri: 単一ユーザーのため冪等 no-op）"""
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me/settings", response_model=UserSettings)
async def get_my_user_settings(thread_repo: ThreadRepoDep) -> UserSettings:
    """ユーザー設定を取得する"""
    locale = await thread_repo.get_display_locale()
    return UserSettings(display_locale=DisplayLocale(locale))


@router.patch("/me/settings", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def update_my_user_settings(
    request: UpdateUserSettingsRequest,
    thread_repo: ThreadRepoDep,
) -> Response:
    """ユーザー設定を更新する"""
    await thread_repo.set_display_locale(request.display_locale.value)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/me/courses")
async def list_my_courses(catalog: CatalogServiceDep) -> list[CourseWithLectures]:
    """受講中のコース一覧を返す（open-quri: index.sqlite に登録されている全コース）"""
    return await catalog.get_courses()
