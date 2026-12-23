"""移行のファイルを守るテスト（番号の並び、migrations.sum の控え、schema.sql とのずれ）

migrations.sum を作り直すときだけ、UPDATE_MIGRATIONS_SUM=1 uv run pytest tests/test_migrations.py を実行する。
"""

import os
import re
import sqlite3
from contextlib import closing
from hashlib import sha256
from pathlib import Path

from quri_desktop_backend.storage import database
from quri_desktop_backend.storage.database import open_database

STORAGE_DIR = Path(database.__file__).parent
MIGRATIONS_DIR = STORAGE_DIR / "migrations"
SUM_FILE = STORAGE_DIR / "migrations.sum"
SCHEMA_FILE = STORAGE_DIR / "schema.sql"
MIGRATION_NAME = re.compile(r"^\d{4}_[a-z0-9_]+\.sql$")


def _migration_files() -> list[Path]:
    return sorted(MIGRATIONS_DIR.glob("*.sql"), key=lambda file: file.name)


def test_migration_files_are_numbered_consecutively_from_one() -> None:
    """移行のファイル名は 4 桁の番号と内容で、1 から欠けも重なりもなく並ぶ"""
    names = [file.name for file in _migration_files()]

    assert names
    assert [name for name in names if not MIGRATION_NAME.match(name)] == []
    assert [int(name[:4]) for name in names] == list(range(1, len(names) + 1))


def test_migrations_sum_lists_every_migration_hash() -> None:
    """migrations.sum は移行のファイルとそのハッシュをすべて並べる"""
    expected = "".join(
        f"{sha256(file.read_bytes()).hexdigest()}  {file.name}\n" for file in _migration_files()
    )
    if os.environ.get("UPDATE_MIGRATIONS_SUM") == "1":
        SUM_FILE.write_text(expected, encoding="utf-8")
        return

    assert SUM_FILE.read_text(encoding="utf-8") == expected, (
        "移行のファイルが migrations.sum と合いません。main に入った移行は書き換えず、次の番号で直します。"
        "まだ入っていない移行を直したときだけ、UPDATE_MIGRATIONS_SUM=1 uv run pytest "
        "tests/test_migrations.py で作り直して一緒にコミットします"
    )


def _structure(conn: sqlite3.Connection) -> dict[str, object]:
    """DB の形を、表ごとの列・外部キー・索引と、トリガー・ビューの SQL で表す

    表は sqlite_master の CREATE 文ではなく PRAGMA で読む。ALTER TABLE で列を足すと CREATE 文の書き方が変わるが、
    形が同じなら等しくなるようにするため。
    """
    structure: dict[str, object] = {}
    tables = conn.execute(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
    ).fetchall()
    for (table,) in tables:
        # 列の順は見ない。ALTER TABLE で足した列は表の最後に付くが、schema.sql では読みやすい位置に書けるようにする
        columns = sorted(
            tuple(row[1:]) for row in conn.execute("SELECT * FROM pragma_table_xinfo(?)", (table,))
        )
        # 複数列の外部キーは 1 つの id に複数の行が並ぶので、id ごとにまとめる。id の値は宣言の順で変わるので見ない
        foreign_keys: dict[int, list[tuple[object, ...]]] = {}
        for row in conn.execute(
            "SELECT * FROM pragma_foreign_key_list(?) ORDER BY id, seq", (table,)
        ):
            foreign_keys.setdefault(row[0], []).append(tuple(row[2:]))
        # UNIQUE などで SQLite が作る索引の名前は宣言の順で変わるので、名前は CREATE INDEX のものだけを見る
        indexes = [
            (
                name if origin == "c" else origin,
                unique,
                partial,
                tuple(
                    row[2]
                    for row in conn.execute(
                        "SELECT * FROM pragma_index_info(?) ORDER BY seqno", (name,)
                    )
                ),
            )
            for _, name, unique, origin, partial in conn.execute(
                "SELECT * FROM pragma_index_list(?)", (table,)
            ).fetchall()
        ]
        structure[f"table {table}"] = {
            "columns": columns,
            "foreign_keys": sorted((tuple(rows) for rows in foreign_keys.values()), key=repr),
            "indexes": sorted(indexes, key=repr),
        }
    for kind, name, sql in conn.execute(
        "SELECT type, name, sql FROM sqlite_master WHERE type IN ('trigger', 'view')"
    ):
        structure[f"{kind} {name}"] = " ".join(sql.split())
    return structure


def _structure_of(sql: str) -> dict[str, object]:
    with closing(sqlite3.connect(":memory:")) as conn:
        conn.executescript(sql)
        return _structure(conn)


def test_schema_sql_matches_migrated_db(tmp_path: Path) -> None:
    """schema.sql は移行をすべて当てた DB と同じ形"""
    path = tmp_path / "db.sqlite"
    open_database(path).close()

    with closing(sqlite3.connect(path)) as migrated:
        assert _structure_of(SCHEMA_FILE.read_text(encoding="utf-8")) == _structure(migrated)


def test_structure_comparison_detects_missing_column() -> None:
    """形の比べ方は、片方の表にだけある列を見つける"""
    assert _structure_of("CREATE TABLE notes (id INTEGER PRIMARY KEY);") != _structure_of(
        "CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT);"
    )


def test_structure_comparison_ignores_how_column_was_added() -> None:
    """形の比べ方は、ALTER TABLE で足した列と最初から書いた列を同じと見る"""
    assert _structure_of(
        "CREATE TABLE notes (id INTEGER PRIMARY KEY);\nALTER TABLE notes ADD COLUMN body TEXT;"
    ) == _structure_of("CREATE TABLE notes (id INTEGER PRIMARY KEY, body TEXT);")
