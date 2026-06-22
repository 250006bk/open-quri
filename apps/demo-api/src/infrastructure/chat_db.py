"""chat.sqlite - チャット永続化データベース

スレッド、シーケンス、メッセージ、ユーザー設定を格納する読み書き可能な DB。
単一ユーザー向けの使い捨て設計（マイグレーションなし、壊れたら削除して再生成）。
"""

import sqlite3
from pathlib import Path

_CHAT_SCHEMA_DDL = """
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


def init_chat_db(path: Path) -> sqlite3.Connection:
    """chat.sqlite を初期化して接続を返す。

    テーブルが存在しない場合は CREATE TABLE IF NOT EXISTS で作成する。
    ファイルが存在しない場合は新規作成する。
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.executescript(_CHAT_SCHEMA_DDL)
    # 単一ユーザー向けのデフォルト設定行を確保
    conn.execute("INSERT OR IGNORE INTO user_settings (id, display_locale) VALUES (1, 'ja')")
    conn.commit()
    return conn
