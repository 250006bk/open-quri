"""トレースステップ識別子の値オブジェクト"""

from dataclasses import dataclass
from uuid import UUID


@dataclass(frozen=True)
class TraceStepId:
    """トレースステップを一意に識別する値オブジェクト

    思考・ツール実行・検索等の個別ステップを識別する
    """

    value: UUID
