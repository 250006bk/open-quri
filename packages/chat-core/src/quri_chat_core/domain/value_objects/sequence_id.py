"""シーケンス識別子の値オブジェクト"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class SequenceId:
    """シーケンスを一意に識別する値オブジェクト

    意味のあるやりとりのまとまり（メッセージの連なり）を識別し、共有単位として機能する
    """

    value: UUID
