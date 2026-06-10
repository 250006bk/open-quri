"""スレッドサマリー - リスト表示用の軽量データ構造"""

from dataclasses import dataclass
from datetime import datetime
from uuid import UUID

from .value_objects.scope import Scope


@dataclass(frozen=True)
class ThreadSummary:
    """スレッド一覧表示用のサマリー情報

    リスト表示に必要な最小限の情報のみを保持。
    全メッセージを含むThreadエンティティよりも軽量。
    """

    external_id: UUID  # API公開用のUUID
    title: str
    message_count: int
    last_message_at: datetime | None
    created_at: datetime
    scope: Scope | None = None
