"""AI が会話の中に出したプロジェクトの案を読み、受け入れ、見送る API（デスクトップ版だけの API）"""

from dataclasses import asdict
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Request, status
from py_models.generated.desktop_models import (
    AcceptedProjectProposal,
    AcceptProjectProposalRequest,
    ErrorResponse,
    UnacceptedProjectProposal,
)
from py_models.generated.desktop_models import ProjectProposal as ProjectProposalModel

from quri_desktop_backend.project.proposals import (
    Accepted,
    Proposal,
    ProposalClosedError,
    ProposalRepository,
)
from quri_desktop_backend.project.repository import ProjectContent, one_line_title

router = APIRouter(prefix="/v1/project-proposals", tags=["projects"])


def _proposal_repo(request: Request) -> ProposalRepository:
    return request.app.state.proposal_repo


ProposalRepoDep = Annotated[ProposalRepository, Depends(_proposal_repo)]

_NOT_FOUND = {404: {"model": ErrorResponse, "description": "指定された提案が存在しない"}}
_CLOSED = {409: {"model": ErrorResponse, "description": "提案への返事を、もう変えられない"}}


def _response(proposal: Proposal | None) -> ProjectProposalModel:
    if proposal is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Project proposal not found"
        )
    body = {"id": proposal.id, **asdict(proposal.content)}
    match proposal.state:
        case Accepted(project_id):
            return ProjectProposalModel(
                AcceptedProjectProposal(**body, status="accepted", project_id=project_id)
            )
        case state:
            return ProjectProposalModel(UnacceptedProjectProposal(**body, status=state.status))


def _closed() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT, detail="Project proposal is already closed"
    )


@router.get("/{proposal_id}", responses=_NOT_FOUND)
def get_project_proposal(proposal_id: UUID, repo: ProposalRepoDep) -> ProjectProposalModel:
    return _response(repo.get(proposal_id))


@router.post("/{proposal_id}/accept", responses=_NOT_FOUND | _CLOSED)
def accept_project_proposal(
    proposal_id: UUID, request: AcceptProjectProposalRequest, repo: ProposalRepoDep
) -> ProjectProposalModel:
    content = ProjectContent(
        title=one_line_title(request.title),
        goal=(request.goal or "").strip() or None,
        description=(request.description or "").strip() or None,
    )
    try:
        return _response(repo.accept(proposal_id, content))
    except ProposalClosedError as exc:
        raise _closed() from exc


@router.post("/{proposal_id}/dismiss", responses=_NOT_FOUND | _CLOSED)
def dismiss_project_proposal(proposal_id: UUID, repo: ProposalRepoDep) -> ProjectProposalModel:
    try:
        return _response(repo.dismiss(proposal_id))
    except ProposalClosedError as exc:
        raise _closed() from exc
