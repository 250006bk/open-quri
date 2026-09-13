"""SqliteThreadRepository のメッセージ編集バージョン分岐の単体テスト

ツリー構築（parent / current_leaf / active_child）、アクティブパス取得と sibling 導出、
current_leaf=NULL のフォールバック、祖先パス取得、バージョン切替、所有権検証を検証する。
"""

import sqlite3
from datetime import UTC, datetime, timedelta
from pathlib import Path
from uuid import uuid4

import pytest
from quri_chat_core.domain.entities.message import Message
from quri_chat_core.domain.entities.sequence import Sequence
from quri_chat_core.domain.entities.thread import Thread
from quri_chat_core.domain.errors import ThreadNotFoundError
from quri_chat_core.domain.value_objects.message_id import MessageId
from quri_chat_core.domain.value_objects.message_role import MessageRole
from quri_chat_core.domain.value_objects.parent_ref import RootParent, SequenceParent
from quri_chat_core.domain.value_objects.sequence_id import SequenceId
from quri_chat_core.domain.value_objects.user_id import UserId

from src.infrastructure.chat_db import init_chat_db
from src.infrastructure.repositories.thread_repository import SqliteThreadRepository

USER = UserId(value="local-user")


@pytest.fixture
def chat_db(tmp_path: Path) -> sqlite3.Connection:
    return init_chat_db(tmp_path / "chat.sqlite")


@pytest.fixture
def repo(chat_db: sqlite3.Connection) -> SqliteThreadRepository:
    return SqliteThreadRepository(chat_db)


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
    async def test_通常送信の連続で親子チェーンが作られる(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_add_sequenceの戻り値にparentが載る(self, repo: SqliteThreadRepository) -> None:
        thread = await repo.create_thread(USER, "ret")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        seq2 = await repo.add_sequence_with_messages(thread.id, _pair("q2", "a2"))
        assert seq1.parent_sequence_id is None
        assert seq2.parent_sequence_id == seq1.id


class TestEditCreatesSibling:
    async def test_編集で同じ親を持つ兄弟バージョンが作られる(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_兄弟のsiblingメタデータが導出される(self, repo: SqliteThreadRepository) -> None:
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
    async def test_存在しない親を指定するとThreadNotFound(
        self, repo: SqliteThreadRepository
    ) -> None:
        thread = await repo.create_thread(USER, "bad-parent")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread.id,
                _pair("q2", "a2"),
                parent=SequenceParent(sequence_id=SequenceId(value=uuid4())),
            )

    async def test_別スレッドの親を指定するとThreadNotFound(
        self, repo: SqliteThreadRepository
    ) -> None:
        thread_a = await repo.create_thread(USER, "A")
        thread_b = await repo.create_thread(USER, "B")
        seq_a = await repo.add_sequence_with_messages(thread_a.id, _pair("qa", "aa"))
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread_b.id, _pair("qb", "ab"), parent=SequenceParent(sequence_id=seq_a.id)
            )

    async def test_親不在で失敗したときsequenceもmessageも保存されない(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        thread = await repo.create_thread(USER, "atomic")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread.id,
                _pair("q2", "a2"),
                parent=SequenceParent(sequence_id=SequenceId(value=uuid4())),
            )
        seq_count = chat_db.execute("SELECT COUNT(*) AS c FROM sequences").fetchone()["c"]
        msg_count = chat_db.execute("SELECT COUNT(*) AS c FROM messages").fetchone()["c"]
        assert seq_count == 1
        assert msg_count == 2


class TestLegacyFallback:
    async def test_current_leafがNULLのスレッドは全件フラットで返る(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        thread = await repo.create_thread(USER, "legacy")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        await repo.add_sequence_with_messages(thread.id, _pair("q2", "a2"))
        # レガシー状態を再現: current_leaf を NULL に戻し、parent リンクも消す
        chat_db.execute("UPDATE threads SET current_leaf_sequence_id = NULL")
        chat_db.execute(
            "UPDATE sequences SET parent_sequence_id = NULL, active_child_sequence_id = NULL"
        )
        chat_db.commit()

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # フォールバック: 全 sequence をフラットに返し、sibling_* は None
        assert len(found.sequences) == 2
        assert found.current_leaf_sequence_id is None
        for s in found.sequences:
            assert s.sibling_index is None
            assert s.sibling_count is None
            assert s.sibling_ids is None


async def _make_legacy_thread(
    repo: SqliteThreadRepository, chat_db: sqlite3.Connection
) -> tuple[Thread, Sequence, Sequence]:
    """レガシースレッド（current_leaf=NULL・parent リンクなしの既存 sequence 2件）を作る。

    バージョン分岐カラム導入前に作られた既存データを再現するため、通常送信で
    2往復を保存した後にツリー列（current_leaf / parent / active_child）を NULL に戻す。
    """
    thread = await repo.create_thread(USER, "legacy-append")
    t0 = datetime(2026, 6, 1, tzinfo=UTC)
    seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1", t0))
    seq2 = await repo.add_sequence_with_messages(
        thread.id, _pair("q2", "a2", t0 + timedelta(minutes=1))
    )
    chat_db.execute("UPDATE threads SET current_leaf_sequence_id = NULL")
    chat_db.execute(
        "UPDATE sequences SET parent_sequence_id = NULL, active_child_sequence_id = NULL"
    )
    chat_db.commit()
    return thread, seq1, seq2


class TestLegacyFlatAppend:
    """レガシースレッドへの書き込み保護（通常送信は tree 化せずフラット追記する）"""

    async def test_レガシースレッドへの通常送信はフラット追記で全履歴が見え続ける(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        thread, seq1, seq2 = await _make_legacy_thread(repo, chat_db)
        seq3 = await repo.add_sequence_with_messages(
            thread.id, _pair("q3", "a3", datetime(2026, 6, 1, 0, 10, tzinfo=UTC))
        )
        # フラット追記なので新 sequence に親は付かない
        assert seq3.parent_sequence_id is None

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # tree 化されず、旧2件＋新1件の全件がフラットで返り続ける
        assert [s.id for s in found.sequences] == [seq1.id, seq2.id, seq3.id]
        assert found.current_leaf_sequence_id is None
        for s in found.sequences:
            assert s.sibling_index is None
            assert s.sibling_count is None
            assert s.sibling_ids is None

    async def test_レガシースレッドへの通常送信でDBのツリー列は据え置きになる(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        thread, _, _ = await _make_legacy_thread(repo, chat_db)
        t3 = datetime(2026, 6, 1, 0, 10, tzinfo=UTC)
        await repo.add_sequence_with_messages(thread.id, _pair("q3", "a3", t3))

        thread_row = chat_db.execute(
            "SELECT current_leaf_sequence_id, updated_at FROM threads WHERE external_id = ?",
            (str(thread.id.value),),
        ).fetchone()
        # current_leaf は据え置き（次回 read もフラットフォールバックに入る）
        assert thread_row["current_leaf_sequence_id"] is None
        # フラット追記でもスレッドの updated_at は最終メッセージ（assistant）時刻へ前進する
        assert thread_row["updated_at"] == (t3 + timedelta(seconds=1)).isoformat()
        # 新 sequence にも parent は付かず、どの行の active_child も立たない
        parent_count = chat_db.execute(
            "SELECT COUNT(*) AS c FROM sequences WHERE parent_sequence_id IS NOT NULL"
        ).fetchone()["c"]
        active_child_count = chat_db.execute(
            "SELECT COUNT(*) AS c FROM sequences WHERE active_child_sequence_id IS NOT NULL"
        ).fetchone()["c"]
        assert parent_count == 0
        assert active_child_count == 0

    async def test_レガシースレッドでも明示parentの編集はツリー化する(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        """保護の境界の固定: フラット追記になるのは通常送信（parent 未指定）だけ。

        SequenceParent（実在の sequence を親に名指し）の編集は quri 側実装と同じく
        レガシーでも tree 化する（現行実装でも通る境界固定テスト。RootParent は
        TestRootParentEdit のとおりレガシーでは拒否される点と対照的）。
        """
        thread, seq1, _ = await _make_legacy_thread(repo, chat_db)
        seq3 = await repo.add_sequence_with_messages(
            thread.id,
            _pair("q2-edited", "a2-edited", datetime(2026, 6, 1, 0, 10, tzinfo=UTC)),
            parent=SequenceParent(sequence_id=seq1.id),
        )

        found = await repo.get_thread_by_external_id(thread.id, USER)
        assert found is not None
        # tree 化: current_leaf が新 sequence を指し、アクティブパスは seq1 → seq3
        assert found.current_leaf_sequence_id == seq3.id
        assert [s.id for s in found.sequences] == [seq1.id, seq3.id]


class TestRootParentEdit:
    """第一階層（root 直下）の編集: 仮想 root を親とする兄弟バージョン作成

    sequence tree は「すべての第一階層 sequence を子に持つ仮想 root ノード」を頂点と
    する単一の木であり、第一階層の編集は RootParent 指定で root の下に兄弟を作る。
    """

    async def test_RootParentで第一階層の兄弟バージョンが作られる(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_RootParent編集後も切替で元の第一階層バージョンと配下が復元される(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_新規スレッドの初回送信はRootParent指定でも通常送信と同じ結果(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_レガシースレッドへのRootParent指定はThreadNotFoundで何も保存されない(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        """レガシースレッドに第一階層のツリーは存在しない（書き込み保護）。

        許すと既存フラット履歴が全てアクティブパスから外れ、かつ NULL 親の既存
        sequence 全体が新 sequence の「兄弟バージョン」として誤表示される。
        set_active_sequence のレガシー拒否と対称の存在隠蔽 404 とする。
        """
        thread, _, _ = await _make_legacy_thread(repo, chat_db)
        with pytest.raises(ThreadNotFoundError):
            await repo.add_sequence_with_messages(
                thread.id,
                _pair("q1-edited", "a1-edited", datetime(2026, 6, 1, 0, 10, tzinfo=UTC)),
                parent=RootParent(),
            )
        # トランザクションごと巻き戻り、sequence / message / current_leaf とも据え置き
        seq_count = chat_db.execute("SELECT COUNT(*) AS c FROM sequences").fetchone()["c"]
        msg_count = chat_db.execute("SELECT COUNT(*) AS c FROM messages").fetchone()["c"]
        assert seq_count == 2
        assert msg_count == 4
        thread_row = chat_db.execute(
            "SELECT current_leaf_sequence_id FROM threads WHERE external_id = ?",
            (str(thread.id.value),),
        ).fetchone()
        assert thread_row["current_leaf_sequence_id"] is None


class TestGetAncestorPath:
    async def test_子から_rootまでの祖先パスを昇順で返す(
        self, repo: SqliteThreadRepository
    ) -> None:
        thread = await repo.create_thread(USER, "anc")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        seq2 = await repo.add_sequence_with_messages(thread.id, _pair("q2", "a2"))
        path = await repo.get_ancestor_path(thread.id, seq2.id, USER)
        assert path is not None
        assert [s.id for s in path] == [seq1.id, seq2.id]  # root 先頭
        # メッセージも復元される（編集モードの文脈構築に使うため）
        assert path[0].messages[0].content == "q1"

    async def test_root指定は自分1件を返す(self, repo: SqliteThreadRepository) -> None:
        thread = await repo.create_thread(USER, "anc-root")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        path = await repo.get_ancestor_path(thread.id, seq1.id, USER)
        assert path is not None
        assert [s.id for s in path] == [seq1.id]

    async def test_存在しないsequenceはNoneを返す(self, repo: SqliteThreadRepository) -> None:
        thread = await repo.create_thread(USER, "anc-missing")
        result = await repo.get_ancestor_path(thread.id, SequenceId(value=uuid4()), USER)
        assert result is None

    async def test_別スレッドのsequenceはNoneを返す(self, repo: SqliteThreadRepository) -> None:
        thread_a = await repo.create_thread(USER, "A")
        thread_b = await repo.create_thread(USER, "B")
        seq_a = await repo.add_sequence_with_messages(thread_a.id, _pair("qa", "aa"))
        result = await repo.get_ancestor_path(thread_b.id, seq_a.id, USER)
        assert result is None


class TestSetActiveSequence:
    async def test_切替でcurrent_leafと経路上のactive_childが更新される(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_切替はネストのページ位置を復元する(self, repo: SqliteThreadRepository) -> None:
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

    async def test_別スレッドのsequenceへの切替はThreadNotFound(
        self, repo: SqliteThreadRepository
    ) -> None:
        thread_a = await repo.create_thread(USER, "A")
        thread_b = await repo.create_thread(USER, "B")
        seq_a = await repo.add_sequence_with_messages(thread_a.id, _pair("qa", "aa"))
        with pytest.raises(ThreadNotFoundError):
            await repo.set_active_sequence(thread_b.id, seq_a.id, USER)

    async def test_存在しないsequenceへの切替はThreadNotFound(
        self, repo: SqliteThreadRepository
    ) -> None:
        thread = await repo.create_thread(USER, "missing")
        await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))
        with pytest.raises(ThreadNotFoundError):
            await repo.set_active_sequence(thread.id, SequenceId(value=uuid4()), USER)

    async def test_レガシースレッドのsequenceへの切替はThreadNotFoundでcurrent_leafは据え置き(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        """レガシースレッド（current_leaf=NULL）の sequence はどのツリーにも属さない。

        切替を許すと current_leaf が立ち thread が tree モードへ反転し、親リンクの無い
        既存履歴がアクティブパスから消える（通常送信のフラット追記保護と同型の履歴消失）。
        レガシースレッドでは API が sequence_id を null で返すため正規クライアントは
        この id を知り得ない＝「ツリーに属さない」existence 隠蔽の 404 として拒否する。
        """
        thread, seq1, _ = await _make_legacy_thread(repo, chat_db)
        with pytest.raises(ThreadNotFoundError):
            await repo.set_active_sequence(thread.id, seq1.id, USER)

        thread_row = chat_db.execute(
            "SELECT current_leaf_sequence_id FROM threads WHERE external_id = ?",
            (str(thread.id.value),),
        ).fetchone()
        assert thread_row["current_leaf_sequence_id"] is None


class TestAddSequenceSiblingMetadata:
    """作成直後の sequence に付く sibling メタデータ（issue #113）

    ストリーム完了時に SSE で配信するバージョン分岐メタデータの供給元。
    read 経路（get_thread_by_external_id）が同じ sequence について返す値と
    一致していないと、送信直後だけ ``n / m`` がずれるため一致まで検証する。
    """

    async def test_新規スレッドの初回送信は親なしの単独兄弟になる(
        self, repo: SqliteThreadRepository
    ) -> None:
        thread = await repo.create_thread(USER, "first")
        seq1 = await repo.add_sequence_with_messages(thread.id, _pair("q1", "a1"))

        assert seq1.parent_sequence_id is None
        assert seq1.sibling_index == 0
        assert seq1.sibling_count == 1
        assert seq1.sibling_ids == (seq1.id,)

    async def test_通常送信は直前の末端を親とする単独兄弟になる(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_編集の戻り値の兄弟メタデータが読み出しと一致する(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_第一階層の編集は既存の第一階層を兄弟に含む(
        self, repo: SqliteThreadRepository
    ) -> None:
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

    async def test_レガシースレッドへのフラット追記では兄弟が確定しない(
        self, repo: SqliteThreadRepository, chat_db: sqlite3.Connection
    ) -> None:
        # ツリーに属さないため、既存のフラット履歴を兄弟バージョンとして
        # 数えてしまわないよう None のままにする（read 経路のフォールバックと対称）。
        thread, _, _ = await _make_legacy_thread(repo, chat_db)
        seq3 = await repo.add_sequence_with_messages(
            thread.id, _pair("q3", "a3", datetime(2026, 6, 1, 0, 10, tzinfo=UTC))
        )

        assert seq3.sibling_index is None
        assert seq3.sibling_count is None
        assert seq3.sibling_ids is None
