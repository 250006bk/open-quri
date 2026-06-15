"""メッセージ識別子の値オブジェクト"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class MessageId:
    """メッセージを一意に識別する値オブジェクト

    発話単位を識別し、型安全性を保証する
    """

    value: UUID
