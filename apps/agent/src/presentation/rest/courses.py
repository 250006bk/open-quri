"""コース・講義・教材 API ルート"""

from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from py_models import (
    CourseDetail,
    LectureDetail,
    LectureListItem,
    MaterialDetail,
    MaterialListItem,
)

from src.presentation.rest.dependencies import CatalogServiceDep

router = APIRouter(tags=["courses"])


@router.get("/v1/courses/{course_slug}", response_model=CourseDetail)
async def get_course(course_slug: str, catalog: CatalogServiceDep) -> CourseDetail:
    """コース詳細を取得する"""
    result = await catalog.get_course(course_slug)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Course not found: {course_slug}",
        )
    return result


@router.get("/v1/courses/{course_slug}/lectures")
async def list_lectures(course_slug: str, catalog: CatalogServiceDep) -> list[LectureListItem]:
    """コースに紐づく講義一覧を取得する"""
    result = await catalog.get_lectures(course_slug)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Course not found: {course_slug}",
        )
    return result


@router.get("/v1/courses/{course_slug}/lectures/{lecture_slug}", response_model=LectureDetail)
async def get_lecture(
    course_slug: str, lecture_slug: str, catalog: CatalogServiceDep
) -> LectureDetail:
    """講義詳細を取得する"""
    result = await catalog.get_lecture(course_slug, lecture_slug)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lecture not found: {course_slug}/{lecture_slug}",
        )
    return result


@router.get("/v1/courses/{course_slug}/materials")
async def list_course_materials(
    course_slug: str, catalog: CatalogServiceDep
) -> list[MaterialListItem]:
    """コースに紐づく教材一覧を取得する"""
    result = await catalog.get_materials_by_course(course_slug)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Course not found: {course_slug}",
        )
    return result


@router.get("/v1/courses/{course_slug}/lectures/{lecture_slug}/materials")
async def list_lecture_materials(
    course_slug: str, lecture_slug: str, catalog: CatalogServiceDep
) -> list[MaterialListItem]:
    """講義に紐づく教材一覧を取得する"""
    result = await catalog.get_materials_by_lecture(course_slug, lecture_slug)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Lecture not found: {course_slug}/{lecture_slug}",
        )
    return result


@router.get("/v1/materials/{material_id}", response_model=MaterialDetail)
async def get_material(material_id: UUID, catalog: CatalogServiceDep) -> MaterialDetail:
    """教材詳細を取得する"""
    result = await catalog.get_material(material_id)
    if result is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Material not found: {material_id}",
        )
    return result
