"""トレースステップエンティティ

バリアント型で ThoughtStep / ToolCallStep を表現する。
永続化粒度: 1推論ブロック = 1 ThoughtStep、1ツール呼び出し = 1 ToolCallStep。
"""

from dataclasses import dataclass
from datetime import datetime
from typing import Any

from .trace_step_id import TraceStepId


@dataclass(frozen=True)
class ThoughtStep:
    """推論ステップ — LLM の内部思考（ツール選択判断、統合方針等）

    reasoning-start → reasoning-end を1レコードに集約。
    content には集約済みテキストを格納する（表示しない場合は空文字列）。
    """

    id: TraceStepId
    content: str
    display_to_user: bool = False
    started_at: datetime | None = None
    finished_at: datetime | None = None


@dataclass(frozen=True)
class ToolCallStep:
    """ツール呼び出しステップ — エージェントによるツール実行

    tool-input-start → tool-input-available → tool-output-available を1レコードに集約。
    tool_name でツール種別を識別し、プレゼンテーション層で日本語ラベルにマッピングする。
    """

    id: TraceStepId
    tool_call_id: str
    tool_name: str
    input: dict[str, Any]
    output: dict[str, Any]
    display_to_user: bool = False
    started_at: datetime | None = None
    finished_at: datetime | None = None


type TraceStep = ThoughtStep | ToolCallStep
