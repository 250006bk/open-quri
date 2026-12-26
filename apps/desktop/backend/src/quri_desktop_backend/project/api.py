"""プロジェクトの一覧・詳細と、プロジェクトの中に会話を作る API（デスクトップ版だけの API）"""

from dataclasses import asdict
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from py_models.generated.desktop_models import (
    CreateProjectThreadRequest,
    CreateProjectThreadResponse,
    ErrorResponse,
    ProjectListItem,
    ProjectListResponse,
)
from py_models.generated.desktop_models import Project as ProjectModel
from py_models.generated.desktop_models import ProjectThread as ProjectThreadModel

from quri_desktop_backend.chat.thread_title import thread_title
from quri_desktop_backend.project.repository import ProjectRepository

router = APIRouter(prefix="/v1/projects", tags=["projects"])


def _project_repo(request: Request) -> ProjectRepository:
    return request.app.state.project_repo


ProjectRepoDep = Annotated[ProjectRepository, Depends(_project_repo)]


def _not_found() -> HTTPException:
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Project not found")


_NOT_FOUND = {404: {"model": ErrorResponse, "description": "指定されたプロジェクトが存在しない"}}


@router.get("")
def list_projects(repo: ProjectRepoDep) -> ProjectListResponse:
    return ProjectListResponse(
        items=[ProjectListItem(id=p.id, title=p.content.title) for p in repo.list_projects()]
    )


@router.get("/{project_id}", responses=_NOT_FOUND)
def get_project(project_id: UUID, repo: ProjectRepoDep) -> ProjectModel:
    project = repo.get(project_id)
    if project is None:
        raise _not_found()
    return ProjectModel(
        id=project.id,
        **asdict(project.content),
        threads=[ProjectThreadModel(id=t.id, title=t.title) for t in repo.list_threads(project.id)],
    )


@router.post("/{project_id}/threads", status_code=status.HTTP_201_CREATED, responses=_NOT_FOUND)
def create_project_thread(
    project_id: UUID, request: CreateProjectThreadRequest, repo: ProjectRepoDep
) -> CreateProjectThreadResponse:
    thread_id = repo.create_thread(project_id, thread_title(request.message))
    if thread_id is None:
        raise _not_found()
    return CreateProjectThreadResponse(id=thread_id.value)
