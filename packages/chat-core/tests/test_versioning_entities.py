"""メッセージ編集バージョン分岐のためのエンティティ拡張テスト

`Sequence` / `Thread` に追加したツリー分岐フィールドの不変性・後方互換・
read 時派生 view メタデータの扱いを検証する。
"""

import dataclasses
import inspect
from uuid import uuid4

import pytest

from quri_chat_core.application.chat_stream_event import StreamCompleted
from quri_chat_core.domain.entities.sequence import Sequence
from quri_chat_core.domain.entities.thread import Thread
from quri_chat_core.domain.value_objects.parent_ref import (
    ParentRef,
    RootParent,
    SequenceParent,
)
from quri_chat_core.domain.value_objects.sequence_id import SequenceId
from quri_chat_core.domain.value_objects.sequence_type import SequenceType
from quri_chat_core.domain.value_objects.thread_id import ThreadId


def _seq_id() -> SequenceId:
    return SequenceId(value=uuid4())


def test_StreamCompletedは兄弟sequence一覧を必須とする() -> None:
    parameter = inspect.signature(StreamCompleted).parameters["sibling_sequence_ids"]
    assert parameter.default is inspect.Parameter.empty


class TestSequenceVersioningFields:
    def test_新フィールドを省略しても従来どおり構築できる(self) -> None:
        # 後方互換: 既存の呼び出し側（新フィールド未指定）を壊さない
        seq = Sequence(id=_seq_id(), type=SequenceType.LEARNER_QUESTION)
        assert seq.parent_sequence_id is None
        assert seq.sibling_index is None
        assert seq.sibling_count is None
        assert seq.sibling_ids is None

    def test_永続stateフィールドを設定して読める(self) -> None:
        parent = _seq_id()
        seq = Sequence(
            id=_seq_id(),
            type=SequenceType.LEARNER_QUESTION,
            parent_sequence_id=parent,
        )
        assert seq.parent_sequence_id == parent

    def test_派生viewメタデータを設定して読める(self) -> None:
        sib0, sib1 = _seq_id(), _seq_id()
        seq = Sequence(
            id=sib1,
            type=SequenceType.LEARNER_QUESTION,
            sibling_index=1,
            sibling_count=2,
            sibling_ids=(sib0, sib1),
        )
        assert seq.sibling_index == 1
        assert seq.sibling_count == 2
        assert seq.sibling_ids == (sib0, sib1)

    def test_sibling_idsはtuple型である(self) -> None:
        seq = Sequence(
            id=_seq_id(),
            type=SequenceType.LEARNER_QUESTION,
            sibling_ids=(_seq_id(),),
        )
        assert isinstance(seq.sibling_ids, tuple)

    def test_replaceは新インスタンスを返し元は不変(self) -> None:
        seq = Sequence(id=_seq_id(), type=SequenceType.LEARNER_QUESTION)
        new_parent = _seq_id()
        updated = dataclasses.replace(seq, parent_sequence_id=new_parent)
        assert updated.parent_sequence_id == new_parent
        assert seq.parent_sequence_id is None  # 元は不変

    def test_frozenで属性代入は失敗する(self) -> None:
        seq = Sequence(id=_seq_id(), type=SequenceType.LEARNER_QUESTION)
        with pytest.raises(dataclasses.FrozenInstanceError):
            seq.parent_sequence_id = _seq_id()  # type: ignore[misc]


class TestThreadVersioningFields:
    def test_current_leafを省略しても従来どおり構築できる(self) -> None:
        thread = Thread(id=ThreadId(value=uuid4()))
        assert thread.current_leaf_sequence_id is None

    def test_current_leafを設定して読める(self) -> None:
        leaf = _seq_id()
        thread = Thread(id=ThreadId(value=uuid4()), current_leaf_sequence_id=leaf)
        assert thread.current_leaf_sequence_id == leaf

    def test_replaceは新インスタンスを返し元は不変(self) -> None:
        thread = Thread(id=ThreadId(value=uuid4()))
        leaf = _seq_id()
        updated = dataclasses.replace(thread, current_leaf_sequence_id=leaf)
        assert updated.current_leaf_sequence_id == leaf
        assert thread.current_leaf_sequence_id is None


class TestParentRef:
    """親指定の値オブジェクト（契約 ChatRequest.parent の discriminated union に対応）"""

    def test_RootParentは引数なしで構築でき値で等価(self) -> None:
        assert RootParent() == RootParent()

    def test_SequenceParentはsequence_idを保持し値で等価(self) -> None:
        sid = _seq_id()
        assert SequenceParent(sequence_id=sid) == SequenceParent(sequence_id=sid)
        assert SequenceParent(sequence_id=sid).sequence_id == sid

    def test_RootParentとSequenceParentは等価にならない(self) -> None:
        assert RootParent() != SequenceParent(sequence_id=_seq_id())

    def test_frozenで属性代入は失敗する(self) -> None:
        parent = SequenceParent(sequence_id=_seq_id())
        with pytest.raises(dataclasses.FrozenInstanceError):
            parent.sequence_id = _seq_id()  # type: ignore[misc]

    def test_union型はisinstanceで判別できる(self) -> None:
        # 実装側（repository）は isinstance で分岐するため、その前提を固定する
        refs: list[ParentRef] = [RootParent(), SequenceParent(sequence_id=_seq_id())]
        assert isinstance(refs[0], RootParent)
        assert isinstance(refs[1], SequenceParent)
