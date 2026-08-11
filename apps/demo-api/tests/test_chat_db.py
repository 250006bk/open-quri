"""chat_db の初期化と軽量カラムマイグレーションの単体テスト

バージョン分岐カラム（threads.current_leaf_sequence_id / sequences.parent_sequence_id /
active_child_sequence_id / updated_at）導入前に作られた既存の chat.sqlite を
init_chat_db が開いたとき、不足カラムが追加されて repository が動くことを検証する。
"""

import sqlite3
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import UUID, uuid4

from quri_chat_core.domain.entities.message import Message
from quri_chat_core.domain.value_objects.message_id import MessageId
from quri_chat_core.domain.value_objects.message_role import MessageRole
from quri_chat_core.domain.value_objects.thread_id import ThreadId
from quri_chat_core.domain.value_objects.user_id import UserId

from src.infrastructure.chat_db import init_chat_db
from src.infrastructure.repositories.thread_repository import SqliteThreadRepository

USER = UserId(value="local-user")

# バージョン分岐カラム導入前（origin/main 時点）の旧スキーマ。
# 既存環境に残っている chat.sqlite を忠実に再現するため、当時の DDL をそのまま埋め込む。
_LEGACY_DDL = """
CREATE TABLE IF NOT EXISTS user_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    display_locale TEXT NOT NULL DEFAULT 'ja',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE TABLE IF NOT EXISTS threads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL DEFAULT '',
    scope TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sequences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    thread_id INTEGER NOT NULL REFERENCES threads(id),
    trace_steps TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    sequence_id INTEGER NOT NULL REFERENCES sequences(id),
    role TEXT NOT NULL,
    content TEXT NOT NULL DEFAULT '',
    citations TEXT,
    msg_references TEXT,
    sent_at TEXT NOT NULL,
    feedback_type TEXT
);
"""

_NEW_THREAD_COLUMNS = {"current_leaf_sequence_id"}
_NEW_SEQUENCE_COLUMNS = {"parent_sequence_id", "active_child_sequence_id", "updated_at"}


def _create_legacy_db(path: Path) -> tuple[str, str, str]:
    """旧スキーマで chat.sqlite を作り、1スレッド2往復（sequence 2件・message 4件）を保存する。

    Returns:
        (thread_external_id, seq1_external_id, seq2_external_id)
    """
    conn = sqlite3.connect(str(path))
    try:
        conn.executescript(_LEGACY_DDL)
        thread_eid = str(uuid4())
        t0 = "2026-06-01T00:00:00+00:00"
        cur = conn.execute(
            "INSERT INTO threads (external_id, title, created_at, updated_at) VALUES (?, ?, ?, ?)",
            (thread_eid, "legacy", t0, t0),
        )
        thread_id = cur.lastrowid
        seq_eids: list[str] = []
        for i, (question, answer) in enumerate((("q1", "a1"), ("q2", "a2"))):
            seq_eid = str(uuid4())
            cur = conn.execute(
                "INSERT INTO sequences (external_id, thread_id, created_at) VALUES (?, ?, ?)",
                (seq_eid, thread_id, f"2026-06-01T00:0{i}:00+00:00"),
            )
            seq_id = cur.lastrowid
            for j, (role, content) in enumerate((("user", question), ("assistant", answer))):
                conn.execute(
                    "INSERT INTO messages (external_id, sequence_id, role, content, sent_at) "
                    "VALUES (?, ?, ?, ?, ?)",
                    (str(uuid4()), seq_id, role, content, f"2026-06-01T00:0{i}:0{j}+00:00"),
                )
            seq_eids.append(seq_eid)
        conn.commit()
    finally:
        conn.close()
    return thread_eid, seq_eids[0], seq_eids[1]


def _columns(conn: sqlite3.Connection, table: str) -> set[str]:
    """カラム名の集合（不足カラムが追加されたかの判定用）。"""
    return {row["name"] for row in conn.execute(f"PRAGMA table_info({table})")}


def _schema(conn: sqlite3.Connection, table: str) -> set[tuple[str, str, int, str | None, int]]:
    """カラムの完全定義の集合（name / type / notnull / dflt_value / pk）。

    移行 DB と新規 DB の同型性を、カラム名だけでなく型・NOT NULL・デフォルト・主キーまで
    含めて比較するため。_ensure_columns と _CHAT_SCHEMA_DDL の間の型定義の乖離
    （例: 片方だけ TEXT を追加）を検出する。cid（カラム順）は ALTER の末尾追加で
    変わり得るので比較に含めない。
    """
    return {
        (row["name"], row["type"], row["notnull"], row["dflt_value"], row["pk"])
        for row in conn.execute(f"PRAGMA table_info({table})")
    }


class TestColumnMigration:
    """既存 DB への軽量カラムマイグレーション（ALTER TABLE ADD COLUMN）"""

    def test_旧スキーマDBを開くと不足カラムが追加される(self, tmp_path: Path) -> None:
        db_path = tmp_path / "chat.sqlite"
        _create_legacy_db(db_path)

        conn = init_chat_db(db_path)
        try:
            assert _NEW_THREAD_COLUMNS <= _columns(conn, "threads")
            assert _NEW_SEQUENCE_COLUMNS <= _columns(conn, "sequences")
        finally:
            conn.close()

    def test_マイグレーションは冪等で既存データを温存する(self, tmp_path: Path) -> None:
        db_path = tmp_path / "chat.sqlite"
        thread_eid, _, _ = _create_legacy_db(db_path)

        # 2回開いても例外なし（不足がなければ何もしない）
        init_chat_db(db_path).close()
        conn = init_chat_db(db_path)
        try:
            thread_row = conn.execute(
                "SELECT external_id, title, current_leaf_sequence_id FROM threads"
            ).fetchone()
            assert thread_row["external_id"] == thread_eid
            assert thread_row["title"] == "legacy"
            # 追加カラムは NULL で初期化される（レガシースレッドの印）
            assert thread_row["current_leaf_sequence_id"] is None
            seq_count = conn.execute("SELECT COUNT(*) AS c FROM sequences").fetchone()["c"]
            msg_count = conn.execute("SELECT COUNT(*) AS c FROM messages").fetchone()["c"]
            assert seq_count == 2
            assert msg_count == 4
        finally:
            conn.close()

    async def test_移行後のレガシーDBでスレッド取得と通常送信がフラットに動く(
        self, tmp_path: Path
    ) -> None:
        """[Medium] 指摘の症状（no such column で落ちる）の解消を repository 実操作で証明する。"""
        db_path = tmp_path / "chat.sqlite"
        thread_eid, seq1_eid, seq2_eid = _create_legacy_db(db_path)

        conn = init_chat_db(db_path)
        try:
            repo = SqliteThreadRepository(conn)
            thread_id = ThreadId(value=UUID(thread_eid))

            found = await repo.get_thread_by_external_id(thread_id, USER)
            assert found is not None
            # レガシーデータはフラットフォールバックで全件返る
            assert [str(s.id.value) for s in found.sequences] == [seq1_eid, seq2_eid]
            assert found.current_leaf_sequence_id is None

            # 通常送信はフラット追記のまま（current_leaf 据え置き＝履歴が見え続ける）
            ts = datetime(2026, 6, 2, tzinfo=UTC)
            await repo.add_sequence_with_messages(
                thread_id,
                (
                    Message(
                        id=MessageId(value=uuid4()),
                        role=MessageRole.USER,
                        content="q3",
                        sent_at=ts,
                    ),
                    Message(
                        id=MessageId(value=uuid4()),
                        role=MessageRole.ASSISTANT,
                        content="a3",
                        sent_at=ts + timedelta(seconds=1),
                    ),
                ),
            )
            found2 = await repo.get_thread_by_external_id(thread_id, USER)
            assert found2 is not None
            assert len(found2.sequences) == 3
            assert found2.current_leaf_sequence_id is None
        finally:
            conn.close()

    def test_移行後のスキーマは新規作成DBと同型になる(self, tmp_path: Path) -> None:
        """マイグレーション定義が _CHAT_SCHEMA_DDL から乖離していないことの担保。

        カラム名だけでなく型・NOT NULL・デフォルト・主キーまで比較し、
        _ensure_columns の型定義が DDL とずれても検出できるようにする。
        """
        migrated_path = tmp_path / "migrated.sqlite"
        fresh_path = tmp_path / "fresh.sqlite"
        _create_legacy_db(migrated_path)

        migrated = init_chat_db(migrated_path)
        fresh = init_chat_db(fresh_path)
        try:
            for table in ("threads", "sequences", "messages", "user_settings"):
                assert _schema(migrated, table) == _schema(fresh, table)
        finally:
            migrated.close()
            fresh.close()
