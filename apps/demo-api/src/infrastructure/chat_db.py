"""chat.sqlite - チャット永続化データベース

スレッド、シーケンス、メッセージ、ユーザー設定を格納する読み書き可能な DB。
単一ユーザー向けの軽量設計。スキーマ進化は CREATE TABLE IF NOT EXISTS と
不足カラムの ALTER TABLE 追加（_ensure_columns）だけで既存 DB を追い付かせる
（それでも壊れたら削除して再生成する運用）。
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
    updated_at TEXT NOT NULL,
    -- メッセージ編集バージョン分岐: 現在表示中の枝の末端 sequence（内部 id）。
    -- NULL の既存スレッドはフラット表示にフォールバックする。
    current_leaf_sequence_id INTEGER REFERENCES sequences(id)
);

CREATE TABLE IF NOT EXISTS sequences (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    external_id TEXT NOT NULL UNIQUE,
    thread_id INTEGER NOT NULL REFERENCES threads(id),
    trace_steps TEXT,
    created_at TEXT NOT NULL,
    -- メッセージ編集バージョン分岐のツリー構造（FK は内部 id・自己参照）。
    -- parent: 直前のやりとり。同じ親を持つ sequence 同士が編集による兄弟バージョン。
    -- active_child: その分岐点で最後に開いた子（ページ位置の保持）。
    parent_sequence_id INTEGER REFERENCES sequences(id),
    active_child_sequence_id INTEGER REFERENCES sequences(id),
    updated_at TEXT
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


def _ensure_columns(conn: sqlite3.Connection) -> None:
    """バージョン分岐導入で追加された4カラムを既存 DB に素朴に追い付かせる。

    バージョン分岐カラム導入前に作られた chat.sqlite でも、repository が
    no such column で落ちずにそのまま使い続けられるようにする。
    冪等（不足がなければ何もしない）。

    汎用マイグレーション機構ではない: chat.sqlite はデモ用でスキーマ不一致時は
    削除・再生成すればよく、将来のスキーマ変更に備えた枠組みへの投資はしない。
    型定義は _CHAT_SCHEMA_DDL と完全一致させること（新規 DB と移行済み DB を同型に
    保つ）。SQLite の制約上、REFERENCES 付きの後付けカラムはデフォルト NULL のみ可。
    """
    threads_cols = {row["name"] for row in conn.execute("PRAGMA table_info(threads)")}
    if "current_leaf_sequence_id" not in threads_cols:
        conn.execute(
            "ALTER TABLE threads ADD COLUMN current_leaf_sequence_id INTEGER REFERENCES sequences(id)"
        )
    seq_cols = {row["name"] for row in conn.execute("PRAGMA table_info(sequences)")}
    if "parent_sequence_id" not in seq_cols:
        conn.execute(
            "ALTER TABLE sequences ADD COLUMN parent_sequence_id INTEGER REFERENCES sequences(id)"
        )
    if "active_child_sequence_id" not in seq_cols:
        conn.execute(
            "ALTER TABLE sequences ADD COLUMN active_child_sequence_id INTEGER "
            "REFERENCES sequences(id)"
        )
    if "updated_at" not in seq_cols:
        conn.execute("ALTER TABLE sequences ADD COLUMN updated_at TEXT")


def init_chat_db(path: Path) -> sqlite3.Connection:
    """chat.sqlite を初期化して接続を返す。

    テーブルが存在しない場合は CREATE TABLE IF NOT EXISTS で作成する。
    ファイルが存在しない場合は新規作成する。
    既存 DB に対しては、後のバージョンで追加されたカラム（バージョン分岐関連）を
    _ensure_columns が ALTER TABLE で補う。
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    conn.execute("PRAGMA journal_mode = WAL")
    conn.executescript(_CHAT_SCHEMA_DDL)
    # 旧スキーマの既存 DB は CREATE TABLE IF NOT EXISTS では更新されないため、
    # 不足カラムをここで追い付かせる
    _ensure_columns(conn)
    # 単一ユーザー向けのデフォルト設定行を確保
    conn.execute("INSERT OR IGNORE INTO user_settings (id, display_locale) VALUES (1, 'ja')")
    conn.commit()
    return conn
