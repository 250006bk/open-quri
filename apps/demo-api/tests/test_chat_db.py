"""chat_dbの初期化とスキーマ不一致時の案内を検証する。"""

import sqlite3
from pathlib import Path

import pytest

from src.infrastructure.chat_db import init_chat_db

_LEGACY_DDL = """
CREATE TABLE threads (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL DEFAULT '',
    scope TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE TABLE sequences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    thread_id INTEGER NOT NULL REFERENCES threads(id),
    trace_steps TEXT,
    created_at TEXT NOT NULL
);

CREATE TABLE messages (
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


def test_新規DBを初期化できる(tmp_path: Path) -> None:
    db_path = tmp_path / "chat.sqlite"

    conn = init_chat_db(db_path)
    try:
        thread_columns = {row["name"] for row in conn.execute("PRAGMA table_info(threads)")}
        sequence_columns = {row["name"] for row in conn.execute("PRAGMA table_info(sequences)")}
        assert "current_leaf_sequence_id" in thread_columns
        assert {
            "parent_sequence_id",
            "active_child_sequence_id",
            "updated_at",
        } <= sequence_columns
    finally:
        conn.close()


def test_現行スキーマDBは再度開ける(tmp_path: Path) -> None:
    db_path = tmp_path / "chat.sqlite"
    init_chat_db(db_path).close()

    init_chat_db(db_path).close()


def test_旧スキーマDBは削除再生成を案内して起動に失敗する(tmp_path: Path) -> None:
    db_path = tmp_path / "chat.sqlite"
    conn = sqlite3.connect(db_path)
    try:
        conn.executescript(_LEGACY_DDL)
        conn.commit()
    finally:
        conn.close()

    with pytest.raises(RuntimeError, match=r"chat\.sqlite.*削除.*再起動"):
        init_chat_db(db_path)

    conn = sqlite3.connect(db_path)
    try:
        thread_columns = {row[1] for row in conn.execute("PRAGMA table_info(threads)")}
        sequence_columns = {row[1] for row in conn.execute("PRAGMA table_info(sequences)")}
        assert "current_leaf_sequence_id" not in thread_columns
        assert "parent_sequence_id" not in sequence_columns
    finally:
        conn.close()


def test_カラム追加済みでも非空で末端未設定の旧DBは起動に失敗する(
    tmp_path: Path,
) -> None:
    db_path = tmp_path / "chat.sqlite"
    conn = init_chat_db(db_path)
    try:
        cursor = conn.execute(
            """
            INSERT INTO threads (external_id, title, created_at, updated_at)
            VALUES ('thread-1', '旧スレッド', '2026-09-22T00:00:00Z', '2026-09-22T00:00:00Z')
            """
        )
        conn.execute(
            """
            INSERT INTO sequences (external_id, thread_id, created_at)
            VALUES ('sequence-1', ?, '2026-09-22T00:00:00Z')
            """,
            (cursor.lastrowid,),
        )
        conn.commit()
    finally:
        conn.close()

    with pytest.raises(RuntimeError, match=r"chat\.sqlite.*削除.*再起動"):
        init_chat_db(db_path)
