"""プロジェクトと、プロジェクトに属する会話を、デスクトップ版の DB に保存する"""

import sqlite3
from dataclasses import dataclass, replace
from datetime import UTC, datetime
from hashlib import sha256
from threading import Lock
from typing import TypedDict
from uuid import UUID, uuid4

from quri_chat_core.domain.value_objects.thread_id import ThreadId


@dataclass(frozen=True)
class ProjectContent:
    """プロジェクトのタイトルとゴールと説明。どれも前後の空白がなく、空でない。タイトルは一行

    goal は、まだ決まっていなければ None。description は、取り組みに固有の背景などを書いた Markdown で、
    なければ None。
    """

    title: str
    goal: str | None
    description: str | None


def one_line_title(title: str) -> str:
    """前後の空白を除き、改行を空白に替えて、一行のタイトルにする

    カードの入力欄は一行で、改行を取り除いて見せるため、残すと、見えているタイトルと違うタイトルで保存される。
    """
    return " ".join(line.strip() for line in title.splitlines() if line.strip())


class StaleDescriptionError(Exception):
    """説明が、渡された印のときから変わっている"""


def description_revision_of(content: ProjectContent) -> str:
    """説明の内容を表す短い印。読んだ後に変わっていないかを、書くときに確かめるために使う"""
    return sha256((content.description or "").encode()).hexdigest()[:12]


@dataclass(frozen=True)
class Project:
    id: UUID
    content: ProjectContent


class ProjectChanges(TypedDict, total=False):
    """プロジェクトの変える項目。変えない項目は入れない（None は、ないものに戻す）"""

    title: str
    goal: str | None
    description: str | None


@dataclass(frozen=True)
class ProjectThread:
    id: UUID
    title: str


def to_content(row: sqlite3.Row) -> ProjectContent:
    return ProjectContent(title=row["title"], goal=row["goal"], description=row["description"])


def _to_project(row: sqlite3.Row) -> Project:
    return Project(id=UUID(row["external_id"]), content=to_content(row))


class ProjectRepository:
    """conn は会話の保存（SqliteThreadRepository）と分ける

    AI のツールと API は別々のスレッドから呼ぶので、操作ごとに接続を排他する。会話の保存も自分の接続を
    自分で排他していて、接続を共有すると、互いの書きかけのトランザクションを確定させてしまう。
    """

    def __init__(self, conn: sqlite3.Connection) -> None:
        self._conn = conn
        self._lock = Lock()

    def find_of_thread(self, thread_id: ThreadId) -> Project | None:
        with self._lock:
            return self._find_of_thread(thread_id)

    def update_of_thread(
        self, thread_id: ThreadId, changes: ProjectChanges, *, read_revision: str | None
    ) -> Project | None:
        """会話の属するプロジェクトの、changes にある項目だけを変える。属していなければ None を返す

        ほかの会話も同じプロジェクトを変えるので、変えない項目は、書く時点で保存されているものを残す。
        説明は、読んだ文に書き足した全体で置き換えるので、read_revision（読んだ説明の印）と比べる。

        Raises:
            StaleDescriptionError: 説明を変えようとしたが、読んだ後に変わっている場合。何も変えない
        """
        with self._lock, self._conn:
            self._conn.execute("BEGIN IMMEDIATE")
            current = self._find_of_thread(thread_id)
            if current is None:
                return None
            if "description" in changes and read_revision != description_revision_of(
                current.content
            ):
                raise StaleDescriptionError
            content = replace(current.content, **changes)
            self._conn.execute(
                "UPDATE projects SET title = ?, goal = ?, description = ? WHERE external_id = ?",
                (content.title, content.goal, content.description, str(current.id)),
            )
        return Project(id=current.id, content=content)

    def list_projects(self) -> tuple[Project, ...]:
        """新しく作った順に返す"""
        with self._lock:
            rows = self._conn.execute(
                "SELECT external_id, title, goal, description FROM projects ORDER BY id DESC"
            ).fetchall()
        return tuple(_to_project(row) for row in rows)

    def get(self, project_id: UUID) -> Project | None:
        with self._lock:
            row = self._conn.execute(
                "SELECT external_id, title, goal, description FROM projects WHERE external_id = ?",
                (str(project_id),),
            ).fetchone()
        return None if row is None else _to_project(row)

    def create_thread(self, project_id: UUID, title: str) -> ThreadId | None:
        """プロジェクトの中に、まだ質問のない会話を作る。プロジェクトがなければ、何も作らず None を返す

        会話を作ってから入れると、間で失敗したときに、どこにも属さない空の会話が残る。
        """
        thread_id = ThreadId(value=uuid4())
        now = datetime.now(UTC).isoformat()
        with self._lock, self._conn:
            created = self._conn.execute(
                "INSERT INTO threads (external_id, title, created_at, updated_at, project_id) "
                "SELECT ?, ?, ?, ?, id FROM projects WHERE external_id = ?",
                (str(thread_id.value), title, now, now, str(project_id)),
            )
        return thread_id if created.rowcount == 1 else None

    def list_threads(self, project_id: UUID) -> tuple[ProjectThread, ...]:
        """プロジェクトに属する会話を、最後に話した順に返す（会話の一覧と同じ並び）"""
        with self._lock:
            rows = self._conn.execute(
                """
                SELECT t.external_id, t.title
                FROM threads t
                JOIN projects p ON p.id = t.project_id
                LEFT JOIN sequences s ON s.thread_id = t.id
                LEFT JOIN messages m ON m.sequence_id = s.id
                WHERE p.external_id = ?
                GROUP BY t.id
                ORDER BY COALESCE(MAX(m.sent_at), t.created_at) DESC
                """,
                (str(project_id),),
            ).fetchall()
        return tuple(ProjectThread(id=UUID(row["external_id"]), title=row["title"]) for row in rows)

    def _find_of_thread(self, thread_id: ThreadId) -> Project | None:
        row = self._conn.execute(
            "SELECT p.external_id, p.title, p.goal, p.description FROM projects p "
            "JOIN threads t ON t.project_id = p.id WHERE t.external_id = ?",
            (str(thread_id.value),),
        ).fetchone()
        return None if row is None else _to_project(row)
