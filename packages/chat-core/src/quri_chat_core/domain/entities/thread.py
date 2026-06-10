"""スレッドエンティティ - 集約ルート"""

from dataclasses import dataclass
from datetime import datetime

from ..value_objects.participant import Participant
from ..value_objects.scope import Scope
from ..value_objects.thread_id import ThreadId
from .sequence import Sequence


@dataclass(frozen=True)
class Thread:
    """会話スレッド集約ルート

    会話セッション単位。コース・講義とのスコープ紐付け用。
    複数のSequenceを含む。

    chat モジュールにおける集約ルート。
    """

    id: ThreadId
    title: str = ""
    scope: Scope | None = None
    participants: tuple[Participant, ...] = ()
    sequences: tuple[Sequence, ...] = ()
    started_at: datetime | None = None  # スレッドが開始された時刻
    last_message_at: datetime | None = None  # 最後のメッセージが追加された時刻
