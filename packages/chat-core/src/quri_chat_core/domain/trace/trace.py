"""トレースエンティティ"""

from dataclasses import dataclass
from datetime import datetime

from .trace_id import TraceId
from .trace_step import TraceStep


@dataclass(frozen=True)
class Trace:
    """LLMによる内部処理のまとまりを表すエンティティ

    LLMによる思考、ツール実行などを追跡・再現・可視化する。
    Sequenceと基本1:1で紐づく。

    学習者視点を含む可観測性モデルとして設計。
    思考過程・検索過程の一部を学習者に表示するため、完全な内部用ログではない。

    外部トレースシステム（LangSmith、OpenTelemetry等）との連携も考慮。
    """

    id: TraceId
    trace_source: str | None = None  # "langsmith" / "otel" など
    external_trace_id: str | None = None  # 外部システムのtrace/run ID
    external_url: str | None = None  # 外部システムのURL（デバッグ用）
    steps: tuple[TraceStep, ...] = ()
    started_at: datetime | None = None
    finished_at: datetime | None = None
