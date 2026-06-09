"""クイズ API スタブ

open-quri ではクイズ出題機能を実装しない。
契約互換のためスタブ応答を返す。
"""

from uuid import UUID

from fastapi import APIRouter, HTTPException, status
from py_models import QuizSessionListItem, QuizSummaryResponse, SubmitQuizRequest

router = APIRouter(tags=["quiz"])

_NOT_ENOUGH_QUESTIONS = (
    "published な問題が 10 問未満です（open-quri ではクイズ出題機能を提供していません）"
)


@router.get(
    "/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/questions",
)
async def fetch_quiz_questions(course_slug: str, lecture_slug: str) -> None:
    """理解度チェック用問題取得（スタブ: published < 10 のため 422）"""
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=_NOT_ENOUGH_QUESTIONS,
    )


@router.post(
    "/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/sessions",
    status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
)
async def submit_quiz_session(
    course_slug: str, lecture_slug: str, request: SubmitQuizRequest
) -> None:
    """理解度チェック回答送信（スタブ: 422）"""
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=_NOT_ENOUGH_QUESTIONS,
    )


@router.get("/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/my-sessions")
async def list_my_quiz_sessions(course_slug: str, lecture_slug: str) -> list[QuizSessionListItem]:
    """受験履歴一覧（スタブ: 空リスト）"""
    return []


@router.get("/v1/quiz/my-sessions/{session_id}")
async def get_my_quiz_session_result(session_id: UUID) -> None:
    """受験結果取得（スタブ: 404）"""
    raise HTTPException(
        status_code=status.HTTP_404_NOT_FOUND,
        detail=f"Session not found: {session_id}",
    )


@router.get("/v1/courses/{course_slug}/lectures/{lecture_slug}/quiz/summary")
async def get_quiz_summary(course_slug: str, lecture_slug: str) -> QuizSummaryResponse:
    """受験サマリ（スタブ: 未受験状態）"""
    return QuizSummaryResponse(
        best_score=None,
        best_total_questions=None,
        latest_score=None,
        latest_total_questions=None,
        attempt_count=0,
        topic_scores=[],
    )
