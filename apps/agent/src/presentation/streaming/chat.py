"""チャットストリーミング API ルート（SSE）

本家 quri の presentation/streaming/chat.py から認可チェック・course membership を除いた移植。
"""

import logging
from collections.abc import AsyncIterator, Iterator
from uuid import uuid4

from fastapi import APIRouter, HTTPException, status
from py_models import (
    ChatRequest,
    ChatStreamDataThread,
    ChatStreamError,
    ChatStreamFinish,
    ChatStreamFinishStep,
    ChatStreamReasoningEnd,
    ChatStreamReasoningStart,
    ChatStreamSourceDocument,
    ChatStreamStart,
    ChatStreamStartStep,
    ChatStreamTextDelta,
    ChatStreamTextEnd,
    ChatStreamTextStart,
    ChatStreamToolInputAvailable,
    ChatStreamToolInputStart,
    ChatStreamToolOutputAvailable,
    ContextReference1,
    ContextReference2,
    DataThreadPayload,
    FinishReason,
    Scope1,
    Scope2,
    SourceType,
    StreamErrorCode,
)
from pydantic import BaseModel
from pydantic_ai.exceptions import ModelHTTPError
from quri_agent_core.domain.chat.errors import ScopeResolutionError
from quri_agent_core.domain.chat.value_objects.context_reference import (
    ContextReference as DomainContextReference,
)
from quri_agent_core.domain.chat.value_objects.context_reference import (
    MaterialReference,
    ProbingResultReference,
)
from quri_agent_core.domain.chat.value_objects.message_id import MessageId
from quri_agent_core.domain.chat.value_objects.scope import CourseScope, LectureScope
from quri_agent_core.domain.chat.value_objects.scope import Scope as DomainScope
from quri_agent_core.domain.chat.value_objects.thread_id import ThreadId
from starlette.responses import StreamingResponse

from src.app.chat import (
    ChatInput,
    ReasoningEndEvent,
    ReasoningStartEvent,
    StreamCompleted,
    TextDeltaEvent,
    ThreadConfirmed,
    ToolInputAvailableEvent,
    ToolInputStartEvent,
    ToolOutputAvailableEvent,
)
from src.presentation.rest.dependencies import SINGLE_USER, ChatUseCaseDep, ThreadRepoDep

logger = logging.getLogger(__name__)

router = APIRouter(tags=["chat"])


def _contract_scope_to_domain(scope: Scope1 | Scope2 | None) -> DomainScope | None:
    if scope is None:
        return None
    if isinstance(scope, Scope1):
        return CourseScope(course_slug=scope.course_slug)
    return LectureScope(course_slug=scope.course_slug, lecture_slug=scope.lecture_slug)


def _contract_reference_to_domain(
    ref: ContextReference1 | ContextReference2,
) -> DomainContextReference:
    if isinstance(ref, ContextReference1):
        return MaterialReference(material_id=ref.material_id)
    return ProbingResultReference(probing_result_id=ref.probing_result_id)


def _sse_event(event: BaseModel) -> str:
    return f"data: {event.model_dump_json()}\n\n"


def _emit_error_and_close(
    started: bool,
    text_started: bool,
    message_id: str,
    text_part_id: str,
    error_code: StreamErrorCode,
    error_text: str,
) -> Iterator[str]:
    """エラー発生時に必要な SSE イベントを補完してストリームを閉じる"""
    if not started:
        yield _sse_event(ChatStreamStart(type="start", messageId=message_id))
        yield _sse_event(ChatStreamStartStep(type="start-step"))
    if not text_started:
        yield _sse_event(ChatStreamTextStart(type="text-start", id=text_part_id))
    yield _sse_event(ChatStreamTextEnd(type="text-end", id=text_part_id))
    yield _sse_event(ChatStreamFinishStep(type="finish-step"))
    yield _sse_event(ChatStreamError(type="error", errorCode=error_code, errorText=error_text))
    yield _sse_event(ChatStreamFinish(type="finish", reason=FinishReason.error))
    yield "data: [DONE]\n\n"


@router.post("/v1/chat")
async def stream_chat(
    request: ChatRequest,
    use_case: ChatUseCaseDep,
    thread_repo: ThreadRepoDep,
) -> StreamingResponse:
    """チャットストリーミングを実行する（SSE）"""
    domain_scope = _contract_scope_to_domain(request.scope.root if request.scope else None)
    domain_references: tuple[DomainContextReference, ...] = ()
    if request.references:
        domain_references = tuple(
            _contract_reference_to_domain(ref.root) for ref in request.references
        )

    # scope + 既存 thread_id の同時指定チェック
    if request.thread_id is not None and domain_scope is not None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                "Cannot set scope on existing thread. Use PATCH /v1/threads/{id} to change scope."
            ),
        )

    # 既存スレッドの存在確認
    scope_to_resolve = domain_scope
    if request.thread_id is not None:
        thread = await thread_repo.get_thread_by_external_id(
            ThreadId(value=request.thread_id), user_sub=SINGLE_USER
        )
        if thread is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Thread not found: {request.thread_id}",
            )
        scope_to_resolve = thread.scope

    # スコープ解決（ストリーミング開始前）
    try:
        resolved_scope = await use_case.resolve_scope(scope_to_resolve)
    except ScopeResolutionError as e:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(e)) from e

    input_data = ChatInput(
        user_sub=SINGLE_USER,
        thread_id=ThreadId(value=request.thread_id) if request.thread_id else None,
        message=request.message,
        resolved_scope=resolved_scope,
        references=domain_references,
    )

    # assistant メッセージ UUID を事前採番（SSE と DB を貫通）
    assistant_message_id = MessageId(value=uuid4())
    message_id = str(assistant_message_id.value)
    text_part_id = str(uuid4())

    async def event_generator() -> AsyncIterator[str]:
        started = False
        text_started = False
        try:
            async for event in use_case.execute(
                input_data, assistant_message_id=assistant_message_id
            ):
                match event:
                    case ThreadConfirmed(thread_id=tid):
                        yield _sse_event(ChatStreamStart(type="start", messageId=message_id))
                        yield _sse_event(
                            ChatStreamDataThread(
                                type="data-thread",
                                data=DataThreadPayload(
                                    threadId=str(tid.value),
                                    requestToken=str(request.request_token),
                                ),
                            )
                        )
                        yield _sse_event(ChatStreamStartStep(type="start-step"))
                        started = True
                    case ReasoningStartEvent(id=rid):
                        yield _sse_event(ChatStreamReasoningStart(type="reasoning-start", id=rid))
                    case ReasoningEndEvent(id=rid):
                        yield _sse_event(ChatStreamReasoningEnd(type="reasoning-end", id=rid))
                    case ToolInputStartEvent(tool_call_id=tc_id, tool_name=name):
                        yield _sse_event(
                            ChatStreamToolInputStart(
                                type="tool-input-start",
                                toolCallId=tc_id,
                                toolName=name,
                            )
                        )
                    case ToolInputAvailableEvent(tool_call_id=tc_id, tool_name=name, input=inp):
                        yield _sse_event(
                            ChatStreamToolInputAvailable(
                                type="tool-input-available",
                                toolCallId=tc_id,
                                toolName=name,
                                input=inp,
                            )
                        )
                    case ToolOutputAvailableEvent(tool_call_id=tc_id, output=out):
                        yield _sse_event(
                            ChatStreamToolOutputAvailable(
                                type="tool-output-available",
                                toolCallId=tc_id,
                                output=out,
                            )
                        )
                    case TextDeltaEvent(content=delta):
                        if not text_started:
                            yield _sse_event(
                                ChatStreamTextStart(type="text-start", id=text_part_id)
                            )
                            text_started = True
                        yield _sse_event(
                            ChatStreamTextDelta(type="text-delta", id=text_part_id, delta=delta)
                        )
                    case StreamCompleted(citations=citations):
                        if not text_started:
                            yield _sse_event(
                                ChatStreamTextStart(type="text-start", id=text_part_id)
                            )
                        yield _sse_event(ChatStreamTextEnd(type="text-end", id=text_part_id))
                        for src_doc in citations:
                            yield _sse_event(
                                ChatStreamSourceDocument(
                                    type="source-document",
                                    sourceType=SourceType(src_doc.source_type),
                                    mediaType=src_doc.media_type,
                                    title=src_doc.title,
                                    excerpt=src_doc.excerpt,
                                    materialId=src_doc.material_id,
                                    pageNumber=src_doc.page_number,
                                )
                            )
                        yield _sse_event(ChatStreamFinishStep(type="finish-step"))
                        yield _sse_event(ChatStreamFinish(type="finish", reason=FinishReason.stop))
                        yield "data: [DONE]\n\n"
        except ModelHTTPError as e:
            logger.exception("LLM API エラー: status_code=%s, body=%s", e.status_code, e.body)
            for chunk in _emit_error_and_close(
                started,
                text_started,
                message_id,
                text_part_id,
                StreamErrorCode.generation_failed,
                "Failed to generate response from the language model.",
            ):
                yield chunk
            return
        except Exception:
            logger.exception("ストリーミング中に予期しないエラーが発生しました")
            for chunk in _emit_error_and_close(
                started,
                text_started,
                message_id,
                text_part_id,
                StreamErrorCode.internal_error,
                "An unexpected error occurred.",
            ):
                yield chunk
            return

        # ThreadConfirmed が来なかった場合の安全策
        if not started:
            yield _sse_event(ChatStreamStart(type="start", messageId=message_id))
            yield _sse_event(ChatStreamStartStep(type="start-step"))
            yield _sse_event(ChatStreamTextStart(type="text-start", id=text_part_id))
            yield _sse_event(ChatStreamTextEnd(type="text-end", id=text_part_id))
            yield _sse_event(ChatStreamFinishStep(type="finish-step"))
            yield _sse_event(ChatStreamFinish(type="finish", reason=FinishReason.stop))
            yield "data: [DONE]\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache"},
    )
