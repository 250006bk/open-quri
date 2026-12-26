"""AI が会話の中に出したプロジェクトの案を、デスクトップ版の DB に保存する。受け入れると、プロジェクトを作る"""

import sqlite3
from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import UTC, datetime
from enum import Enum, auto
from threading import Lock
from typing import Literal
from uuid import UUID, uuid4

from quri_chat_core.domain.value_objects.thread_id import ThreadId

from quri_desktop_backend.project.repository import ProjectContent, to_content


@dataclass(frozen=True)
class Unaccepted:
    """まだ受け入れていない提案

    open は返事待ち、dismissed は見送ったもの、closed は同じ会話の別の提案からプロジェクトを作ったもの。
    """

    status: Literal["open", "dismissed", "closed"]


@dataclass(frozen=True)
class Accepted:
    """受け入れて、プロジェクトを作った提案"""

    project_id: UUID


@dataclass(frozen=True)
class Proposal:
    """プロジェクトの案と、学ぶ人の返事"""

    id: UUID
    content: ProjectContent
    state: Unaccepted | Accepted


class NotProposed(Enum):
    """提案を出さなかった理由"""

    ALREADY_IN_PROJECT = auto()
    DISMISSED = auto()


class ProposalClosedError(Exception):
    """会話がもうプロジェクトに入っているので、返事を変えられない"""


_SELECT = """
SELECT pp.id AS row_id, pp.thread_id, pp.external_id, pp.title, pp.goal, pp.description,
       pp.dismissed, p.external_id AS project_external_id, t.project_id IS NOT NULL AS thread_in_project
FROM project_proposals pp
JOIN threads t ON t.id = pp.thread_id
LEFT JOIN projects p ON p.id = pp.project_id
"""


# 表示中の版の質問と回答。画面は、ツールの記録にある提案の ID からカードを出す
_SHOWN_SEQUENCES = """
WITH RECURSIVE shown AS (
    SELECT s.parent_sequence_id, s.trace_steps
    FROM threads t JOIN sequences s ON s.id = t.current_leaf_sequence_id
    WHERE t.external_id = :thread_id
    UNION ALL
    SELECT s.parent_sequence_id, s.trace_steps
    FROM shown JOIN sequences s ON s.id = shown.parent_sequence_id
)
"""


def _to_proposal(row: sqlite3.Row) -> Proposal:
    state: Unaccepted | Accepted
    if row["project_external_id"] is not None:
        state = Accepted(project_id=UUID(row["project_external_id"]))
    elif row["thread_in_project"]:
        state = Unaccepted("closed")
    else:
        state = Unaccepted("dismissed" if row["dismissed"] else "open")
    return Proposal(id=UUID(row["external_id"]), content=to_content(row), state=state)


class ProposalRepository:
    """conn を会話やプロジェクトの保存と分ける理由は、ProjectRepository と同じ"""

    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn
        self._lock = Lock()

    @contextmanager
    def _writing(self) -> Iterator[None]:
        """確かめてから書き終えるまで、ほかの接続に書かせない（続けて押されても、プロジェクトを 2 つ作らない）"""
        with self._lock, self._conn:
            self._conn.execute("BEGIN IMMEDIATE")
            yield

    def propose(self, thread_id: ThreadId, content: ProjectContent) -> Proposal | NotProposed:
        """会話に提案を出す。学ぶ人が見送った会話には、もう出さない

        前の提案にも返事できるままにする。質問を編集した回答が失敗すると、画面は編集前の枝に戻り、
        新しい提案は見えなくなるため。
        """
        with self._writing():
            thread = self._conn.execute(
                "SELECT id, project_id FROM threads WHERE external_id = ?", (str(thread_id.value),)
            ).fetchone()
            if thread["project_id"] is not None:
                return NotProposed.ALREADY_IN_PROJECT
            if self._dismissed_in_thread(thread_id) is not None:
                return NotProposed.DISMISSED
            proposal = Proposal(id=uuid4(), content=content, state=Unaccepted("open"))
            self._conn.execute(
                "INSERT INTO project_proposals "
                "(external_id, thread_id, title, goal, description, created_at) "
                "VALUES (?, ?, ?, ?, ?, ?)",
                (
                    str(proposal.id),
                    thread["id"],
                    content.title,
                    content.goal,
                    content.description,
                    datetime.now(UTC).isoformat(),
                ),
            )
        return proposal

    def dismissed_in_thread(self, thread_id: ThreadId) -> Proposal | None:
        """会話で見送った提案を返す。どの版で見送ったかは問わない"""
        with self._lock:
            return self._dismissed_in_thread(thread_id)

    def last_shown_in_thread(self, thread_id: ThreadId) -> Proposal | None:
        """表示中の版に出ている、最後の提案を返す。ほかの版の提案は画面に出ておらず、学ぶ人が返事できない"""
        with self._lock:
            row = self._conn.execute(
                _SHOWN_SEQUENCES + _SELECT + "WHERE t.external_id = :thread_id AND EXISTS ("
                "SELECT 1 FROM shown WHERE instr(shown.trace_steps, pp.external_id)"
                ") ORDER BY pp.id DESC LIMIT 1",
                {"thread_id": str(thread_id.value)},
            ).fetchone()
        return None if row is None else _to_proposal(row)

    def get(self, proposal_id: UUID) -> Proposal | None:
        with self._lock:
            return self._get(proposal_id)

    def accept(self, proposal_id: UUID, content: ProjectContent) -> Proposal | None:
        """渡した内容でプロジェクトを作り、提案の出た会話を入れる。提案がなければ None を返す

        提案の内容も、作ったときのものに置き換える。もう受け入れていれば、何も作らず、置き換えない。

        Raises:
            ProposalClosedError: 会話が、別の提案から作ったプロジェクトに入っている場合
        """
        with self._writing():
            row = self._find(proposal_id)
            if row is None:
                return None
            proposal = _to_proposal(row)
            if isinstance(proposal.state, Accepted):
                return proposal
            if proposal.state.status == "closed":
                raise ProposalClosedError
            project_id = uuid4()
            created = self._conn.execute(
                "INSERT INTO projects (external_id, title, goal, description, created_at) "
                "VALUES (?, ?, ?, ?, ?)",
                (
                    str(project_id),
                    content.title,
                    content.goal,
                    content.description,
                    datetime.now(UTC).isoformat(),
                ),
            )
            self._conn.execute(
                "UPDATE threads SET project_id = ? WHERE id = ?",
                (created.lastrowid, row["thread_id"]),
            )
            self._conn.execute(
                "UPDATE project_proposals SET project_id = ?, title = ?, goal = ?, "
                "description = ?, dismissed = 0 WHERE id = ?",
                (
                    created.lastrowid,
                    content.title,
                    content.goal,
                    content.description,
                    row["row_id"],
                ),
            )
            return self._get(proposal_id)

    def dismiss(self, proposal_id: UUID) -> Proposal | None:
        """提案を見送る。提案がなければ None を返す

        Raises:
            ProposalClosedError: 会話がもうプロジェクトに入っている場合
        """
        with self._writing():
            row = self._find(proposal_id)
            if row is None:
                return None
            if _to_proposal(row).state not in (Unaccepted("open"), Unaccepted("dismissed")):
                raise ProposalClosedError
            self._conn.execute(
                "UPDATE project_proposals SET dismissed = 1 WHERE id = ?", (row["row_id"],)
            )
            return self._get(proposal_id)

    def _get(self, proposal_id: UUID) -> Proposal | None:
        row = self._find(proposal_id)
        return None if row is None else _to_proposal(row)

    def _find(self, proposal_id: UUID) -> sqlite3.Row | None:
        return self._conn.execute(
            _SELECT + "WHERE pp.external_id = ?", (str(proposal_id),)
        ).fetchone()

    def _dismissed_in_thread(self, thread_id: ThreadId) -> Proposal | None:
        row = self._conn.execute(
            _SELECT + "WHERE t.external_id = ? AND pp.dismissed ORDER BY pp.id DESC LIMIT 1",
            (str(thread_id.value),),
        ).fetchone()
        return None if row is None else _to_proposal(row)
