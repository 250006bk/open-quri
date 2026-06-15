"""SqliteThreadRepository - SQLite による ThreadRepository 実装"""

import asyncio
import json
import sqlite3
from datetime import UTC, datetime
from typing import Any
from uuid import UUID, uuid4

from quri_chat_core.domain.entities.message import Message
from quri_chat_core.domain.entities.sequence import Sequence
from quri_chat_core.domain.entities.thread import Thread
from quri_chat_core.domain.errors import (
    CorruptMessageDataError,
    CorruptTraceDataError,
    MessageNotFoundError,
    ThreadCreationFailedError,
    ThreadNotFoundError,
)
from quri_chat_core.domain.thread_summary import ThreadSummary
from quri_chat_core.domain.trace.trace import Trace
from quri_chat_core.domain.trace.trace_id import TraceId
from quri_chat_core.domain.trace.trace_step import ThoughtStep, ToolCallStep
from quri_chat_core.domain.trace.trace_step import TraceStep as DomainTraceStep
from quri_chat_core.domain.trace.trace_step_id import TraceStepId
from quri_chat_core.domain.value_objects.context_reference import (
    ContextReference,
    MaterialReference,
    ProbingResultReference,
)
from quri_chat_core.domain.value_objects.message_feedback_type import MessageFeedbackType
from quri_chat_core.domain.value_objects.message_id import MessageId
from quri_chat_core.domain.value_objects.message_role import MessageRole
from quri_chat_core.domain.value_objects.scope import CourseScope, LectureScope, Scope
from quri_chat_core.domain.value_objects.sequence_id import SequenceId
from quri_chat_core.domain.value_objects.sequence_type import SequenceType
from quri_chat_core.domain.value_objects.source_document import SourceDocument
from quri_chat_core.domain.value_objects.thread_id import ThreadId
from quri_chat_core.domain.value_objects.user_id import UserId

# ──────────────────────────────────────────────────────
# Datetime helpers
# ──────────────────────────────────────────────────────


def _now_str() -> str:
    return datetime.now(UTC).isoformat()


def _parse_dt(s: str) -> datetime:
    dt = datetime.fromisoformat(s)
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=UTC)
    return dt


# ──────────────────────────────────────────────────────
# Scope JSON helpers
# ──────────────────────────────────────────────────────


def _scope_to_json(scope: Scope | None) -> str | None:
    if scope is None:
        return None
    if isinstance(scope, CourseScope):
        return json.dumps({"type": "course", "course_slug": scope.course_slug})
    return json.dumps(
        {
            "type": "lecture",
            "course_slug": scope.course_slug,
            "lecture_slug": scope.lecture_slug,
        }
    )


def _json_to_scope(s: str | None) -> Scope | None:
    if s is None:
        return None
    data = json.loads(s)
    if data.get("type") == "course":
        return CourseScope(course_slug=data["course_slug"])
    if data.get("type") == "lecture":
        return LectureScope(course_slug=data["course_slug"], lecture_slug=data["lecture_slug"])
    return None


# ──────────────────────────────────────────────────────
# Citations / References JSON helpers
# ──────────────────────────────────────────────────────


def _citations_to_json(citations: tuple[SourceDocument, ...]) -> str | None:
    """SourceDocument タプルを JSON 文字列に変換する。

    安定したフィールドのみ永続化する: source_type, media_type, title, excerpt,
    material_id, page_number。document_type / source_uri は永続化せず、読み取り時は
    SourceDocument のデフォルト（file / 空文字）に戻る（matsuolab/quri #683 と同方針）。
    """
    if not citations:
        return None
    return json.dumps(
        [
            {
                "source_type": c.source_type,
                "media_type": c.media_type,
                "title": c.title,
                "excerpt": c.excerpt,
                "material_id": str(c.material_id),
                "page_number": c.page_number,
            }
            for c in citations
        ]
    )


def _json_to_citations(s: str | None, message_id: UUID) -> tuple[SourceDocument, ...]:
    """JSON 文字列を SourceDocument タプルへ復元する。

    document_type / source_uri は永続化されていないため SourceDocument のデフォルト値
    （file / 空文字）に戻る。旧形式に document_type / source_uri が含まれていても無視する。
    """
    if s is None:
        return ()
    try:
        data = json.loads(s)
        return tuple(
            SourceDocument(
                source_type=item["source_type"],
                media_type=item["media_type"],
                title=item["title"],
                excerpt=item["excerpt"],
                material_id=UUID(item["material_id"]),
                page_number=item.get("page_number"),
            )
            for item in data
        )
    except (KeyError, TypeError, ValueError) as e:
        raise CorruptMessageDataError(
            MessageId(value=message_id), f"citations JSON のパースに失敗: {e}"
        ) from e


def _references_to_json(references: tuple[ContextReference, ...]) -> str | None:
    if not references:
        return None
    rows: list[dict[str, Any]] = []
    for ref in references:
        if isinstance(ref, MaterialReference):
            rows.append({"type": "material", "material_id": str(ref.material_id)})
        else:
            rows.append(
                {
                    "type": "probing_result",
                    "probing_result_id": str(ref.probing_result_id),
                }
            )
    return json.dumps(rows)


def _json_to_references(s: str | None) -> tuple[ContextReference, ...]:
    if s is None:
        return ()
    data = json.loads(s)
    refs: list[ContextReference] = []
    for item in data:
        if item.get("type") == "material":
            refs.append(MaterialReference(material_id=UUID(item["material_id"])))
        elif item.get("type") == "probing_result":
            refs.append(ProbingResultReference(probing_result_id=UUID(item["probing_result_id"])))
    return tuple(refs)


# ──────────────────────────────────────────────────────
# Trace JSON helpers (matsuolab/quri の infra/repositories/thread_repository.py と同形式)
# ──────────────────────────────────────────────────────


def _trace_to_json(trace: Trace | None) -> str | None:
    if trace is None:
        return None
    steps: list[dict[str, Any]] = []
    for step in trace.steps:
        if isinstance(step, ThoughtStep):
            steps.append({"type": "thought", "id": str(step.id.value), "content": step.content})
        elif isinstance(step, ToolCallStep):
            steps.append(
                {
                    "type": "tool_call",
                    "id": str(step.id.value),
                    "tool_call_id": step.tool_call_id,
                    "tool_name": step.tool_name,
                    "input": step.input,
                    "output": step.output,
                }
            )
    return json.dumps(steps)


def _json_to_trace(s: str | None, sequence_id: UUID) -> Trace | None:
    if s is None:
        return None
    try:
        data = json.loads(s)
        steps: list[DomainTraceStep] = []
        for item in data:
            step_type = item["type"]
            step_id = TraceStepId(value=UUID(item["id"]))
            if step_type == "thought":
                steps.append(ThoughtStep(id=step_id, content=item["content"]))
            elif step_type == "tool_call":
                steps.append(
                    ToolCallStep(
                        id=step_id,
                        tool_call_id=item["tool_call_id"],
                        tool_name=item["tool_name"],
                        input=item.get("input", {}),
                        output=item.get("output", {}),
                    )
                )
            else:
                raise CorruptTraceDataError(
                    SequenceId(value=sequence_id), f"未知の trace step type: {step_type!r}"
                )
    except (KeyError, TypeError, ValueError, AttributeError) as e:
        raise CorruptTraceDataError(
            SequenceId(value=sequence_id), f"trace_steps JSON のパースに失敗: {e}"
        ) from e
    if not steps:
        return None
    return Trace(id=TraceId(value=sequence_id), steps=tuple(steps))


# ──────────────────────────────────────────────────────
# Repository implementation
# ──────────────────────────────────────────────────────


class SqliteThreadRepository:
    """ThreadRepository Protocol の SQLite 実装。

    単一ユーザー向けのため user_sub は受け取るが無視する。
    TODO: マルチユーザー対応復帰時に user_sub チェーンを再実装する。
    """

    def __init__(self, conn: sqlite3.Connection):
        self._conn = conn

    # ──────────────────────────────────────────────────────
    # ThreadRepository Protocol メソッド (async → to_thread)
    # ──────────────────────────────────────────────────────

    async def create_thread(
        self, user_sub: UserId, title: str, scope: Scope | None = None
    ) -> Thread:
        return await asyncio.to_thread(self._create_thread_sync, title, scope)

    async def get_thread_by_external_id(
        self, external_id: ThreadId, user_sub: UserId
    ) -> Thread | None:
        return await asyncio.to_thread(self._get_thread_sync, external_id.value)

    async def list_threads_by_user(self, user_sub: UserId) -> tuple[ThreadSummary, ...]:
        return await asyncio.to_thread(self._list_threads_sync)

    async def add_sequence_with_messages(
        self,
        thread_external_id: ThreadId,
        messages: tuple[Message, ...],
        trace: Trace | None = None,
    ) -> Sequence:
        return await asyncio.to_thread(
            self._add_sequence_sync, thread_external_id.value, messages, trace
        )

    async def update_thread_scope(
        self, external_id: ThreadId, user_sub: UserId, scope: Scope | None
    ) -> None:
        return await asyncio.to_thread(self._update_thread_scope_sync, external_id.value, scope)

    async def get_message_owned_by(
        self, message_external_id: MessageId, user_sub: UserId
    ) -> Message | None:
        return await asyncio.to_thread(self._get_message_sync, message_external_id.value)

    async def save_message(self, message: Message, user_sub: UserId) -> None:
        return await asyncio.to_thread(self._save_message_sync, message)

    # ──────────────────────────────────────────────────────
    # User settings (Protocol 外 — presentation から直接呼び出し)
    # ──────────────────────────────────────────────────────

    async def get_display_locale(self) -> str:
        """display_locale を返す（デフォルト 'ja'）"""
        return await asyncio.to_thread(self._get_display_locale_sync)

    async def set_display_locale(self, locale: str) -> None:
        return await asyncio.to_thread(self._set_display_locale_sync, locale)

    # ──────────────────────────────────────────────────────
    # Sync implementation
    # ──────────────────────────────────────────────────────

    def _create_thread_sync(self, title: str, scope: Scope | None) -> Thread:
        now = _now_str()
        external_id = str(uuid4())
        self._conn.execute(
            "INSERT INTO threads (external_id, title, scope, created_at, updated_at) "
            "VALUES (?, ?, ?, ?, ?)",
            (external_id, title, _scope_to_json(scope), now, now),
        )
        self._conn.commit()
        return Thread(
            id=ThreadId(value=UUID(external_id)),
            title=title,
            scope=scope,
            started_at=_parse_dt(now),
            last_message_at=None,
            sequences=(),
        )

    def _get_thread_sync(self, external_id: UUID) -> Thread | None:
        rows = self._conn.execute(
            """
            SELECT t.external_id AS t_eid, t.title AS t_title, t.scope AS t_scope,
                   t.created_at AS t_created,
                   s.external_id AS s_eid, s.trace_steps AS s_trace, s.created_at AS s_created,
                   m.external_id AS m_eid, m.role AS m_role, m.content AS m_content,
                   m.citations AS m_cit, m.msg_references AS m_ref,
                   m.sent_at AS m_sent, m.feedback_type AS m_feedback
            FROM threads t
            LEFT JOIN sequences s ON s.thread_id = t.id
            LEFT JOIN messages m ON m.sequence_id = s.id
            WHERE t.external_id = ?
            ORDER BY s.created_at ASC, m.sent_at ASC
            """,
            (str(external_id),),
        ).fetchall()

        if not rows:
            return None

        first = rows[0]
        sequences: dict[str, list[Message]] = {}
        sequence_traces: dict[str, Trace | None] = {}
        sequence_order: list[str] = []
        last_message_at: datetime | None = None

        for row in rows:
            s_eid = row["s_eid"]
            if s_eid is None:
                continue
            if s_eid not in sequences:
                sequences[s_eid] = []
                sequence_order.append(s_eid)
                sequence_traces[s_eid] = _json_to_trace(row["s_trace"], UUID(s_eid))
            m_eid = row["m_eid"]
            if m_eid is None:
                continue
            msg_uuid = UUID(m_eid)
            fb_raw = row["m_feedback"]
            msg = Message(
                id=MessageId(value=msg_uuid),
                role=MessageRole(row["m_role"]),
                content=row["m_content"],
                sent_at=_parse_dt(row["m_sent"]),
                references=_json_to_references(row["m_ref"]),
                citations=_json_to_citations(row["m_cit"], msg_uuid),
                feedback=MessageFeedbackType(fb_raw) if fb_raw else None,
            )
            sequences[s_eid].append(msg)
            if last_message_at is None or msg.sent_at > last_message_at:
                last_message_at = msg.sent_at

        return Thread(
            id=ThreadId(value=UUID(first["t_eid"])),
            title=first["t_title"],
            scope=_json_to_scope(first["t_scope"]),
            started_at=_parse_dt(first["t_created"]),
            last_message_at=last_message_at,
            sequences=tuple(
                Sequence(
                    id=SequenceId(value=UUID(s_eid)),
                    type=SequenceType.LEARNER_QUESTION,
                    messages=tuple(sequences[s_eid]),
                    trace=sequence_traces.get(s_eid),
                )
                for s_eid in sequence_order
            ),
        )

    def _list_threads_sync(self) -> tuple[ThreadSummary, ...]:
        rows = self._conn.execute(
            """
            SELECT t.external_id, t.title, t.scope, t.created_at,
                   COUNT(m.id) AS message_count, MAX(m.sent_at) AS last_message_at
            FROM threads t
            LEFT JOIN sequences s ON s.thread_id = t.id
            LEFT JOIN messages m ON m.sequence_id = s.id
            GROUP BY t.id
            ORDER BY COALESCE(MAX(m.sent_at), t.created_at) DESC
            """
        ).fetchall()
        return tuple(
            ThreadSummary(
                external_id=UUID(row["external_id"]),
                title=row["title"],
                message_count=row["message_count"],
                last_message_at=_parse_dt(row["last_message_at"])
                if row["last_message_at"]
                else None,
                created_at=_parse_dt(row["created_at"]),
                scope=_json_to_scope(row["scope"]),
            )
            for row in rows
        )

    def _add_sequence_sync(
        self, thread_external_id: UUID, messages: tuple[Message, ...], trace: Trace | None
    ) -> Sequence:
        with self._conn:  # BEGIN / COMMIT / ROLLBACK
            thread_row = self._conn.execute(
                "SELECT id FROM threads WHERE external_id = ?", (str(thread_external_id),)
            ).fetchone()
            if thread_row is None:
                raise ThreadNotFoundError(ThreadId(value=thread_external_id))
            thread_internal_id = thread_row["id"]

            # sequence 挿入
            seq_eid = str(uuid4())
            now = _now_str()
            self._conn.execute(
                "INSERT INTO sequences (external_id, thread_id, trace_steps, created_at) "
                "VALUES (?, ?, ?, ?)",
                (seq_eid, thread_internal_id, _trace_to_json(trace), now),
            )
            seq_row = self._conn.execute(
                "SELECT id FROM sequences WHERE external_id = ?", (seq_eid,)
            ).fetchone()
            if seq_row is None:
                raise ThreadCreationFailedError("sequence creation returned no result")
            seq_internal_id = seq_row["id"]

            # messages 挿入
            saved_messages: list[Message] = []
            for msg in messages:
                # UUID(int=0) はマジック値 → 新規採番（Protocol 互換）
                if msg.id.value == UUID(int=0):
                    m_eid = str(uuid4())
                else:
                    m_eid = str(msg.id.value)
                self._conn.execute(
                    "INSERT INTO messages "
                    "(external_id, sequence_id, role, content, citations, msg_references, sent_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?)",
                    (
                        m_eid,
                        seq_internal_id,
                        msg.role.value,
                        msg.content,
                        _citations_to_json(msg.citations),
                        _references_to_json(msg.references),
                        msg.sent_at.isoformat(),
                    ),
                )
                saved_messages.append(
                    Message(
                        id=MessageId(value=UUID(m_eid)),
                        role=msg.role,
                        content=msg.content,
                        sent_at=msg.sent_at,
                        references=msg.references,
                        citations=msg.citations,
                    )
                )

            # thread の updated_at を更新
            if saved_messages:
                self._conn.execute(
                    "UPDATE threads SET updated_at = ? WHERE id = ?",
                    (saved_messages[-1].sent_at.isoformat(), thread_internal_id),
                )

        return Sequence(
            id=SequenceId(value=UUID(seq_eid)),
            type=SequenceType.LEARNER_QUESTION,
            messages=tuple(saved_messages),
            trace=trace,
        )

    def _update_thread_scope_sync(self, external_id: UUID, scope: Scope | None) -> None:
        now = _now_str()
        cursor = self._conn.execute(
            "UPDATE threads SET scope = ?, updated_at = ? WHERE external_id = ?",
            (_scope_to_json(scope), now, str(external_id)),
        )
        self._conn.commit()
        if cursor.rowcount == 0:
            raise ThreadNotFoundError(ThreadId(value=external_id))

    def _get_message_sync(self, message_external_id: UUID) -> Message | None:
        row = self._conn.execute(
            "SELECT external_id, role, content, sent_at, feedback_type "
            "FROM messages WHERE external_id = ?",
            (str(message_external_id),),
        ).fetchone()
        if row is None:
            return None
        fb_raw = row["feedback_type"]
        return Message(
            id=MessageId(value=UUID(row["external_id"])),
            role=MessageRole(row["role"]),
            content=row["content"],
            sent_at=_parse_dt(row["sent_at"]),
            feedback=MessageFeedbackType(fb_raw) if fb_raw else None,
        )

    def _save_message_sync(self, message: Message) -> None:
        cursor = self._conn.execute(
            "UPDATE messages SET feedback_type = ? WHERE external_id = ?",
            (
                message.feedback.value if message.feedback is not None else None,
                str(message.id.value),
            ),
        )
        self._conn.commit()
        if cursor.rowcount == 0:
            raise MessageNotFoundError(message.id)

    def _get_display_locale_sync(self) -> str:
        row = self._conn.execute("SELECT display_locale FROM user_settings WHERE id = 1").fetchone()
        return row["display_locale"] if row else "ja"

    def _set_display_locale_sync(self, locale: str) -> None:
        now = _now_str()
        self._conn.execute(
            "UPDATE user_settings SET display_locale = ?, updated_at = ? WHERE id = 1",
            (locale, now),
        )
        self._conn.commit()
