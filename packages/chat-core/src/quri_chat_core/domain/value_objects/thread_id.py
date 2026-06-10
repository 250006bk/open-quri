"""スレッド識別子の値オブジェクト"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class ThreadId:
    """スレッドを一意に識別する値オブジェクト

    会話セッション単位を識別し、型安全性を保証する
    """

    value: UUID
