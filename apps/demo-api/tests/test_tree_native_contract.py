"""tree-nativeなスレッド詳細の公開契約を検証する。"""

from uuid import uuid4

import pytest
from py_models import ChatMessage, ThreadDetail
from pydantic import ValidationError


def test_chat_messageはsequenceメタデータを必須とする() -> None:
    with pytest.raises(ValidationError) as exc_info:
        ChatMessage(
            id=uuid4(),
            role="user",
            content="質問",
            sent_at="2026-09-21T00:00:00Z",
            feedback=None,
        )

    missing_fields = {error["loc"] for error in exc_info.value.errors()}
    assert missing_fields == {
        ("sequence_id",),
        ("parent_sequence_id",),
        ("sibling_index",),
        ("sibling_count",),
        ("sibling_ids",),
    }


def test_thread_detailは空スレッドでもcurrent_leafを明示する() -> None:
    with pytest.raises(ValidationError) as exc_info:
        ThreadDetail(id=uuid4(), title="空スレッド", messages=[])

    assert {error["loc"] for error in exc_info.value.errors()} == {("current_leaf_sequence_id",)}
    detail = ThreadDetail(
        id=uuid4(), title="空スレッド", messages=[], current_leaf_sequence_id=None
    )
    assert detail.current_leaf_sequence_id is None
