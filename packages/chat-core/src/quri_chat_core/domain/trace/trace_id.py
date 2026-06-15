"""トレース識別子の値オブジェクト"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class TraceId:
    """トレースを一意に識別する値オブジェクト

    LLMによる内部処理のまとまりを識別する
    """

    value: UUID
