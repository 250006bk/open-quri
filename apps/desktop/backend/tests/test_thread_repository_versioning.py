"""SqliteThreadRepositoryのメッセージ編集バージョン分岐の単体テスト。

ツリー構築、アクティブパスと兄弟metadata、祖先パス、バージョン切替、
所有権検証を検証する。
"""

import sqlite3
from collections.abc import Iterator
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import pytest
from quri_chat_core.domain.entities.message import Message
from quri_chat_core.domain.errors import ThreadNotFoundError
from quri_chat_core.domain.value_objects.message_id import MessageId
from quri_chat_core.domain.value_objects.message_role import MessageRole
from quri_chat_core.domain.value_objects.parent_ref import RootParent, SequenceParent
from quri_chat_core.domain.value_objects.sequence_id import SequenceId
from quri_chat_core.domain.value_objects.user_id import UserId

from quri_desktop_backend.storage.database import open_database
from quri_desktop_backend.storage.thread_repository import SqliteThreadRepository

USER = UserId(value="local-user")


@pytest.fixture
def db(tmp_path: Path) -> Iterator[sqlite3.Connection]:
    with closing(open_database(tmp_path / "db.sqlite")) as conn:
        yield conn


@pytest.fixture
def repo(db: sqlite3.Connection) -> SqliteThreadRepository:
    return SqliteThreadRepository(db)


def _pair(
    user_content: str, asst_content: str, when: datetime | None = None
) -> tuple[Message, ...]:
    """1往復（user + assistant）を作る。created_at の安定ソート検証用に時刻を渡せる。"""
    ts = when or datetime.now(UTC)
    return (
        Message(
            id=MessageId(value=uuid4()), role=MessageRole.USER, content=user_content, sent_at=ts
        ),
        Message(
            id=MessageId(value=uuid4()),
            role=MessageRole.ASSISTANT,
            content=asst_content,
            sent_at=ts + timedelta(seconds=1),
        ),
    )


class TestTreeConstruction:
    async def test_consecutive_sends_form_parent_chain(self, repo: SqliteThreadRepository) -> None:
        """通常送信の連続で親子チェーンが作られる"""
        thread = await repo.create_thread(USER, "chain")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        seq2 = await repo.add_sequence_with_messages(thread.id, _pair("q2", "a2"))

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # アクティブパスは root→leaf の1本道
        assert [s.id for s in found.sequences] == [seq1.id, seq2.id]
        # seq2 の親は seq1
        assert found.sequences[1].parent_sequence_id == seq1.id
        # root の親は None
        assert found.sequences[0].parent_sequence_id is None
        # current_leaf は末端 seq2
        assert found.current_leaf_sequence_id == seq2.id

    async def test_added_sequence_includes_parent(self, repo: SqliteThreadRepository) -> None:
        """追加した sequence の戻り値に parent が載る"""
        thread = await repo.create_thread(USER, "ret")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        seq2 = await repo.add_sequence_with_messages(thread.id, _pair("q2", "a2"))
        assert seq1.parent_sequence_id is None
        assert seq2.parent_sequence_id == seq1.id


class TestEditCreatesSibling:
    async def test_edit_creates_sibling_version(self, repo: SqliteThreadRepository) -> None:
        """編集で同じ親を持つ兄弟バージョンが作られる"""
        thread = await repo.create_thread(USER, "edit")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        # seq2 を作成（編集元）。戻り値は使わず、編集後に seq1→seq2' へ移ることを検証する
        await repo.add_sequence_with_messages(
            thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
        )
        # seq2 を編集 = seq2 と同じ親(seq1)を持つ兄弟 seq2' を作る
        seq2b = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2-edited", "a2-edited", t0 + timedelta(minutes=2)),
            parent=SequenceParent(sequence_id=seq1.id),
        )
        assert seq2b.parent_sequence_id == seq1.id

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # 編集後のアクティブパスは seq1 → seq2'（seq2 は経路外）
        assert [s.id for s in found.sequences] == [seq1.id, seq2b.id]
        assert found.current_leaf_sequence_id == seq2b.id

    async def test_derives_sibling_metadata(self, repo: SqliteThreadRepository) -> None:
        """兄弟の sibling メタデータが導出される"""
        thread = await repo.create_thread(USER, "siblings")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq2 = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2", "a2", t0 + timedelta(minutes=1)),
            parent=SequenceParent(sequence_id=seq1.id),
        )
        seq2b = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2b", "a2b", t0 + timedelta(minutes=2)),
            parent=SequenceParent(sequence_id=seq1.id),
        )

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # アクティブパス末端 = seq2b（最後に作った枝）
        leaf = found.sequences[-1]
        assert leaf.id == seq2b.id
        assert leaf.sibling_count == 2
        # created_at, id 昇順で seq2(index0), seq2b(index1)
        assert leaf.sibling_index == 1
        assert leaf.sibling_ids is not None
        assert list(leaf.sibling_ids) == [seq2.id, seq2b.id]
        # sibling_ids[sibling_index] は自分自身
        assert leaf.sibling_ids[leaf.sibling_index] == seq2b.id
        # 兄弟が1件の root は sibling_count=1
        root = found.sequences[0]
        assert root.sibling_count == 1
        assert root.sibling_index == 0


class TestEditParentValidation:
    async def test_unknown_parent_raises(self, repo: SqliteThreadRepository) -> None:
        """存在しない親を指定すると ThreadNotFoundError"""
        thread = await repo.create_thread(USER, "bad-parent")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread.id,
                _pair("q2", "a2"),
                parent=SequenceParent(sequence_id=SequenceId(value=uuid4())),
            )

    async def test_parent_from_another_thread_raises(self, repo: SqliteThreadRepository) -> None:
        """別スレッドの親を指定すると ThreadNotFoundError"""
        thread_a = await repo.create_thread(USER, "A")
        thread_b = await repo.create_thread(USER, "B")
        seq_a = await repo.add_sequence_with_messages(thread_a.id, _pair("qa", "aa"))
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread_b.id, _pair("qb", "ab"), parent=SequenceParent(sequence_id=seq_a.id)
            )

    async def test_missing_parent_saves_nothing(
        self, repo: SqliteThreadRepository, db: sqlite3.Connection
    ) -> None:
        """親不在で失敗したとき、sequence も message も保存されない"""
        thread = await repo.create_thread(USER, "atomic")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread.id,
                _pair("q2", "a2"),
                parent=SequenceParent(sequence_id=SequenceId(value=uuid4())),
            )
        seq_count = db.execute("SELECT COUNT(*) AS c FROM sequences").fetchone()["c"]
        msg_count = db.execute("SELECT COUNT(*) AS c FROM messages").fetchone()["c"]
        assert seq_count == 1
        assert msg_count == 2


class TestRootParentEdit:
    """第一階層（root 直下）の編集: 仮想 root を親とする兄弟バージョン作成

    sequence tree は「すべての第一階層 sequence を子に持つ仮想 root ノード」を頂点と
    する単一の木であり、第一階層の編集は RootParent 指定で root の下に兄弟を作る。
    """

    async def test_root_parent_creates_top_level_sibling(
        self, repo: SqliteThreadRepository
    ) -> None:
        """RootParent で第一階層の兄弟バージョンが作られる"""
        thread = await repo.create_thread(USER, "root-edit")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        await repo.add_sequence_with_messages(
            thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
        )
        # 第一階層 seq1 を編集 = 仮想 root を親とする兄弟 seq1' を作る
        seq1b = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q1-edited", "a1-edited", t0 + timedelta(minutes=2)),
            parent=RootParent(),
        )
        assert seq1b.parent_sequence_id is None  # root 直下

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # アクティブパスは seq1' のみ（seq1 → seq2 の枝は経路外）
        assert [s.id for s in found.sequences] == [seq1b.id]
        assert found.current_leaf_sequence_id == seq1b.id
        # 第一階層同士は仮想 root を共通の親とする兄弟（created_at, id 昇順）
        head = found.sequences[0]
        assert head.sibling_count == 2
        assert head.sibling_index == 1
        assert head.sibling_ids is not None
        assert list(head.sibling_ids) == [seq1.id, seq1b.id]

    async def test_switching_back_after_root_edit_restores_original_branch(
        self, repo: SqliteThreadRepository
    ) -> None:
        """RootParent での編集後も、切替で元の第一階層バージョンと配下が復元される"""
        thread = await repo.create_thread(USER, "root-switch")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq2 = await repo.add_sequence_with_messages(
            thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
        )
        await repo.add_sequence_with_messages(
            thread.id,
            _pair("q1-edited", "a1-edited", t0 + timedelta(minutes=2)),
            parent=RootParent(),
        )
        # 元の第一階層バージョン seq1 へ切替 → active_child(=seq2) を下ってページ位置復元
        await repo.set_active_sequence(thread.id, seq1.id, USER)

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        assert found.current_leaf_sequence_id == seq2.id
        assert [s.id for s in found.sequences] == [seq1.id, seq2.id]

    async def test_first_send_with_root_parent_matches_normal_send(
        self, repo: SqliteThreadRepository
    ) -> None:
        """新規スレッドの初回送信は、RootParent 指定でも通常送信と同じ結果"""
        # 「初回送信 = root を親とする sequence 作成」の同一操作性（区別する理由が無い）
        thread = await repo.create_thread(USER, "root-first")
        seq1 = await repo.add_sequence_with_messages(
            thread.id, _pair("q1", "a1"), parent=RootParent()
        )
        assert seq1.parent_sequence_id is None

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        assert [s.id for s in found.sequences] == [seq1.id]
        assert found.current_leaf_sequence_id == seq1.id
        assert found.sequences[0].sibling_count == 1


class TestGetAncestorPath:
    async def test_returns_path_from_root_to_sequence(self, repo: SqliteThreadRepository) -> None:
        """子から root までの祖先パスを昇順で返す"""
        thread = await repo.create_thread(USER, "anc")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        seq2 = await repo.add_sequence_with_messages(thread.id, _pair("q2", "a2"))
        path = await repo.get_ancestor_path(thread.id, seq2.id, USER)
        assert path is not None
        assert [s.id for s in path] == [seq1.id, seq2.id]
        # メッセージも復元される（編集モードの文脈構築に使うため）
        assert path[0].messages[0].content == "q1"

    async def test_root_path_contains_only_itself(self, repo: SqliteThreadRepository) -> None:
        """root 指定は自分 1 件を返す"""
        thread = await repo.create_thread(USER, "anc-root")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        path = await repo.get_ancestor_path(thread.id, seq1.id, USER)
        assert path is not None
        assert [s.id for s in path] == [seq1.id]

    async def test_unknown_sequence_returns_none(self, repo: SqliteThreadRepository) -> None:
        """存在しない sequence は None を返す"""
        thread = await repo.create_thread(USER, "anc-missing")
        result = await repo.get_ancestor_path(thread.id, SequenceId(value=uuid4()), USER)
        assert result is None

    async def test_sequence_from_another_thread_returns_none(
        self, repo: SqliteThreadRepository
    ) -> None:
        """別スレッドの sequence は None を返す"""
        thread_a = await repo.create_thread(USER, "A")
        thread_b = await repo.create_thread(USER, "B")
        seq_a = await repo.add_sequence_with_messages(thread_a.id, _pair("qa", "aa"))
        result = await repo.get_ancestor_path(thread_b.id, seq_a.id, USER)
        assert result is None


class TestSetActiveSequence:
    async def test_switch_updates_current_leaf_and_active_children(
        self, repo: SqliteThreadRepository
    ) -> None:
        """切替で current_leaf と経路上の active_child が更新される"""
        thread = await repo.create_thread(USER, "switch")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq2 = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2", "a2", t0 + timedelta(minutes=1)),
            parent=SequenceParent(sequence_id=seq1.id),
        )
        # seq2 の兄弟 seq2b を作り leaf=seq2b にする（戻り値は使わない）
        await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2b", "a2b", t0 + timedelta(minutes=2)),
            parent=SequenceParent(sequence_id=seq1.id),
        )
        # 現在 leaf=seq2b。seq2 へ切替
        await repo.set_active_sequence(thread.id, seq2.id, USER)

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        assert found.current_leaf_sequence_id == seq2.id
        assert [s.id for s in found.sequences] == [seq1.id, seq2.id]

    async def test_switch_restores_nested_position(self, repo: SqliteThreadRepository) -> None:
        """切替はネストのページ位置を復元する"""
        thread = await repo.create_thread(USER, "nested")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        # seq1 → seq2 → seq3 のチェーン（seq2.active_child=seq3, leaf=seq3）
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq2 = await repo.add_sequence_with_messages(
            thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
        )
        seq3 = await repo.add_sequence_with_messages(
            thread.id, _pair("q3", "a3", t0 + timedelta(minutes=2))
        )
        # seq2 を編集して兄弟 seq2b を作り、表示を seq1→seq2b の枝へ移す（leaf=seq2b）
        await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2b", "a2b", t0 + timedelta(minutes=3)),
            parent=SequenceParent(sequence_id=seq1.id),
        )
        # seq2 へ切替で戻すと、seq2 の active_child(=seq3) を下って seq3 が末端として復元される
        await repo.set_active_sequence(thread.id, seq2.id, USER)

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        assert found.current_leaf_sequence_id == seq3.id
        assert [s.id for s in found.sequences] == [seq1.id, seq2.id, seq3.id]

    async def test_switching_to_another_threads_sequence_raises(
        self, repo: SqliteThreadRepository
    ) -> None:
        """別スレッドの sequence への切替は ThreadNotFoundError"""
        thread_a = await repo.create_thread(USER, "A")
        thread_b = await repo.create_thread(USER, "B")
        seq_a = await repo.add_sequence_with_messages(thread_a.id, _pair("qa", "aa"))
        with pytest.raises(ThreadNotFoundError):
            await repo.set_active_sequence(thread_b.id, seq_a.id, USER)

    async def test_switching_to_unknown_sequence_raises(self, repo: SqliteThreadRepository) -> None:
        """存在しない sequence への切替は ThreadNotFoundError"""
        thread = await repo.create_thread(USER, "missing")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        with pytest.raises(ThreadNotFoundError):
            await repo.set_active_sequence(thread.id, SequenceId(value=uuid4()), USER)


class TestAddSequenceSiblingMetadata:
    """作成直後の sequence に付く sibling メタデータ

    ストリーム完了時に SSE で配信するバージョン分岐メタデータの供給元。
    read 経路（get_thread_by_external_id）が同じ sequence について返す値と
    一致していないと、送信直後だけ ``n / m`` がずれるため一致まで検証する。
    """

    async def test_first_send_has_no_parent_or_siblings(self, repo: SqliteThreadRepository) -> None:
        """新規スレッドの初回送信は親なしの単独兄弟になる"""
        thread = await repo.create_thread(USER, "first")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))

        assert seq1.parent_sequence_id is None
        assert seq1.sibling_index == 0
        assert seq1.sibling_count == 1
        assert seq1.sibling_ids == (seq1.id,)

    async def test_normal_send_follows_current_leaf(self, repo: SqliteThreadRepository) -> None:
        """通常送信は直前の末端を親とする単独兄弟になる"""
        thread = await repo.create_thread(USER, "append")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq2 = await repo.add_sequence_with_messages(
            thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
        )

        assert seq2.parent_sequence_id == seq1.id
        assert seq2.sibling_index == 0
        assert seq2.sibling_count == 1
        assert seq2.sibling_ids == (seq2.id,)

    async def test_edit_result_matches_read_sibling_metadata(
        self, repo: SqliteThreadRepository
    ) -> None:
        """編集の戻り値の兄弟メタデータが読み出しと一致する"""
        thread = await repo.create_thread(USER, "edit-return")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq2 = await repo.add_sequence_with_messages(
            thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
        )
        seq2b = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2b", "a2b", t0 + timedelta(minutes=2)),
            parent=SequenceParent(sequence_id=seq1.id),
        )

        # 経路外の seq2 を含む全兄弟が created_at, id 昇順で載る
        assert seq2b.sibling_index == 1
        assert seq2b.sibling_count == 2
        assert seq2b.sibling_ids == (seq2.id, seq2b.id)

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        leaf = found.sequences[-1]
        assert leaf.id == seq2b.id
        assert (leaf.sibling_index, leaf.sibling_count, leaf.sibling_ids) == (
            seq2b.sibling_index,
            seq2b.sibling_count,
            seq2b.sibling_ids,
        )

    async def test_top_level_edit_includes_existing_siblings(
        self, repo: SqliteThreadRepository
    ) -> None:
        """第一階層の編集は既存の第一階層を兄弟に含む"""
        thread = await repo.create_thread(USER, "root-edit")
        t0 = datetime(2026, 6, 1, tzinfo=UTC)
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
        seq1b = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q1b", "a1b", t0 + timedelta(minutes=1)),
            parent=RootParent(),
        )

        assert seq1b.parent_sequence_id is None
        assert seq1b.sibling_index == 1
        assert seq1b.sibling_count == 2
        assert seq1b.sibling_ids == (seq1.id, seq1b.id)
