"""ChatUseCase - LLM チャットストリーミングユースケース"""

import dataclasses
import logging
from collections.abc import AsyncIterator
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Any
from uuid import uuid4

from quri_agent_core.app.chat_engine import ChatEngine
from quri_agent_core.app.chat_engine_event import (
    ReasoningCompleted,
    ReasoningStarted,
    TextDelta,
    ToolCallStarted,
    ToolInputAvailable,
    ToolOutputAvailable,
)
from quri_agent_core.domain.auth.user_id import UserId
from quri_agent_core.domain.chat.entities.message import Message
from quri_agent_core.domain.chat.entities.thread import Thread
from quri_agent_core.domain.chat.errors import ThreadNotFoundError
from quri_agent_core.domain.chat.thread_repository import ThreadRepository
from quri_agent_core.domain.chat.trace.trace import Trace
from quri_agent_core.domain.chat.trace.trace_id import TraceId
from quri_agent_core.domain.chat.trace.trace_step import ThoughtStep, ToolCallStep
from quri_agent_core.domain.chat.trace.trace_step import TraceStep as DomainTraceStep
from quri_agent_core.domain.chat.trace.trace_step_id import TraceStepId
from quri_agent_core.domain.chat.value_objects.context_reference import ContextReference
from quri_agent_core.domain.chat.value_objects.message_id import MessageId
from quri_agent_core.domain.chat.value_objects.message_role import MessageRole
from quri_agent_core.domain.chat.value_objects.resolved_scope import ResolvedScope
from quri_agent_core.domain.chat.value_objects.scope import Scope
from quri_agent_core.domain.chat.value_objects.sequence_id import SequenceId
from quri_agent_core.domain.chat.value_objects.source_document import SourceDocument
from quri_agent_core.domain.chat.value_objects.thread_id import ThreadId

from src.app.catalog import ScopeResolver

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ChatInput:
    """チャット入力データ"""

    user_sub: UserId
    thread_id: ThreadId | None
    message: str
    resolved_scope: ResolvedScope | None = None
    references: tuple[ContextReference, ...] = ()


@dataclass(frozen=True)
class ThreadConfirmed:
    """スレッド確定イベント"""

    thread_id: ThreadId


@dataclass(frozen=True)
class TextDeltaEvent:
    """テキスト差分イベント"""

    content: str


@dataclass(frozen=True)
class ReasoningStartEvent:
    """推論開始イベント"""

    id: str


@dataclass(frozen=True)
class ReasoningEndEvent:
    """推論終了イベント"""

    id: str


@dataclass(frozen=True)
class ToolInputStartEvent:
    """ツール呼び出し開始イベント"""

    tool_call_id: str
    tool_name: str


@dataclass(frozen=True)
class ToolInputAvailableEvent:
    """ツール入力確定イベント"""

    tool_call_id: str
    tool_name: str
    input: dict[str, Any]


@dataclass(frozen=True)
class ToolOutputAvailableEvent:
    """ツール実行完了イベント"""

    tool_call_id: str
    output: dict[str, Any]


@dataclass(frozen=True)
class StreamCompleted:
    """ストリーム完了イベント"""

    message_id: MessageId
    sequence_id: SequenceId
    citations: tuple[SourceDocument, ...]


type ChatEvent = (
    ThreadConfirmed
    | TextDeltaEvent
    | ReasoningStartEvent
    | ReasoningEndEvent
    | ToolInputStartEvent
    | ToolInputAvailableEvent
    | ToolOutputAvailableEvent
    | StreamCompleted
)


class ChatUseCase:
    """LLM チャットストリーミングユースケース（認可チェック・宿題検出なし）

    本家 quri の ChatUseCase からの簡略移植。
    削除したもの: user_sub 認可、homework_detector、course membership enforcement。
    TODO: マルチユーザー対応復帰時に認可チェーンを再実装する。
    """

    def __init__(
        self,
        repository: ThreadRepository,
        engine: ChatEngine,
        scope_resolver: ScopeResolver,
    ):
        self._repository = repository
        self._engine = engine
        self._scope_resolver = scope_resolver

    async def resolve_scope(self, scope: Scope | None) -> ResolvedScope | None:
        """スコープ slug を人間が読める名前に解決する"""
        return await self._scope_resolver.resolve_scope(scope)

    async def execute(
        self,
        input_data: ChatInput,
        *,
        assistant_message_id: MessageId,
    ) -> AsyncIterator[ChatEvent]:
        """チャットストリーミングを実行する

        イベント順序: ThreadConfirmed → delta* → StreamCompleted
        delta はリアルタイム配信、DB 保存はストリーミング完了後。

        Args:
            input_data: チャット入力データ（resolved_scope を含む）
            assistant_message_id: SSE start.messageId と DB に貫通させる assistant UUID

        Yields:
            ChatEvent: ThreadConfirmed → delta* → StreamCompleted
        """
        # 1. スレッド取得または新規作成
        thread: Thread
        if input_data.thread_id is None:
            title = self._generate_title(input_data.message)
            scope = input_data.resolved_scope.to_scope() if input_data.resolved_scope else None
            thread = await self._repository.create_thread(
                user_sub=input_data.user_sub,
                title=title,
                scope=scope,
            )
            history: tuple[Message, ...] = ()
        else:
            found = await self._repository.get_thread_by_external_id(
                input_data.thread_id, user_sub=input_data.user_sub
            )
            if found is None:
                raise ThreadNotFoundError(input_data.thread_id)
            thread = found
            history = self._extract_message_history(thread)

        # 2. ThreadConfirmed イベントを先行配信
        yield ThreadConfirmed(thread_id=thread.id)

        # 3. LLM ストリーミング応答をリアルタイム配信
        full_response = ""
        collected_citations: list[SourceDocument] = []
        trace_steps: list[DomainTraceStep] = []
        tool_step_index: dict[str, int] = {}

        async for event in self._engine.stream_response(
            input_data.message, history, resolved_scope=input_data.resolved_scope
        ):
            match event:
                case TextDelta(content=delta):
                    full_response += delta
                    yield TextDeltaEvent(content=delta)
                case SourceDocument() as src_doc:
                    collected_citations.append(src_doc)
                case ReasoningStarted(id=reasoning_id):
                    yield ReasoningStartEvent(id=reasoning_id)
                case ReasoningCompleted(id=reasoning_id, content=content):
                    if content:
                        trace_steps.append(
                            ThoughtStep(id=TraceStepId(value=uuid4()), content=content)
                        )
                    yield ReasoningEndEvent(id=reasoning_id)
                case ToolCallStarted(tool_call_id=tc_id, tool_name=name):
                    tool_step_index[tc_id] = len(trace_steps)
                    trace_steps.append(
                        ToolCallStep(
                            id=TraceStepId(value=uuid4()),
                            tool_call_id=tc_id,
                            tool_name=name,
                            input={},
                            output={},
                        )
                    )
                    yield ToolInputStartEvent(tool_call_id=tc_id, tool_name=name)
                case ToolInputAvailable(tool_call_id=tc_id, tool_name=name, input=inp):
                    idx = tool_step_index.get(tc_id)
                    if idx is not None:
                        existing = trace_steps[idx]
                        if isinstance(existing, ToolCallStep):
                            trace_steps[idx] = dataclasses.replace(existing, input=inp)
                    yield ToolInputAvailableEvent(tool_call_id=tc_id, tool_name=name, input=inp)
                case ToolOutputAvailable(tool_call_id=tc_id, output=out):
                    idx = tool_step_index.get(tc_id)
                    if idx is not None:
                        existing = trace_steps[idx]
                        if isinstance(existing, ToolCallStep):
                            trace_steps[idx] = dataclasses.replace(existing, output=out)
                    else:
                        logger.warning(
                            "ToolOutputAvailable received without prior ToolCallStarted: "
                            "tool_call_id=%s",
                            tc_id,
                        )
                        trace_steps.append(
                            ToolCallStep(
                                id=TraceStepId(value=uuid4()),
                                tool_call_id=tc_id,
                                tool_name="unknown",
                                input={},
                                output=out,
                            )
                        )
                    yield ToolOutputAvailableEvent(tool_call_id=tc_id, output=out)

        # 4. ストリーミング完了後に DB 永続化
        now = datetime.now(UTC)
        # SQLite は gen_random_uuid 非対応のため全メッセージ事前採番
        user_message = Message(
            id=MessageId(value=uuid4()),
            role=MessageRole.USER,
            content=input_data.message,
            sent_at=now,
            references=input_data.references,
        )
        assistant_message = Message(
            id=assistant_message_id,
            role=MessageRole.ASSISTANT,
            content=full_response,
            sent_at=now,
            citations=tuple(collected_citations),
        )
        trace = Trace(id=TraceId(value=uuid4()), steps=tuple(trace_steps)) if trace_steps else None
        sequence = await self._repository.add_sequence_with_messages(
            thread_external_id=thread.id,
            messages=(user_message, assistant_message),
            trace=trace,
        )

        # 5. 完了イベント
        yield StreamCompleted(
            message_id=sequence.messages[1].id,
            sequence_id=sequence.id,
            citations=tuple(collected_citations),
        )

    def _generate_title(self, message: str, max_length: int = 50) -> str:
        """メッセージからスレッドタイトルを生成する"""
        if len(message) <= max_length:
            return message
        return message[:max_length] + "..."

    def _extract_message_history(self, thread: Thread) -> tuple[Message, ...]:
        """スレッドから全メッセージを時系列順に抽出する"""
        messages: list[Message] = []
        for sequence in thread.sequences:
            messages.extend(sequence.messages)
        return tuple(sorted(messages, key=lambda m: m.sent_at))
