"""チャットエンジンイベント型定義

ストリーミング中に ChatEngine が yield するイベント。
SSE プレゼンテーション層へのマッピング元となる。

NOTE: reasoning / tool イベントはストリーミング UX 用のイベント粒度であり、
永続化（TraceStep）の粒度とは独立。永続化時に集約するかどうかは実装ストーリーで決定する。
"""

from dataclasses import dataclass
from typing import Any

# SourceDocument は domain VO (永続化対象 Message.citations のため) で、
# このモジュールでは ChatEngineEvent union の member 型として import するのみ。
# 利用側は `from quri_chat_core.domain.value_objects.source_document import SourceDocument`
# に統一する (re-export しない)。
from quri_chat_core.domain.value_objects.source_document import SourceDocument

__all__ = [
    "ChatEngineEvent",
    "FigureDrawing",
    "ReasoningCompleted",
    "ReasoningStarted",
    "TextDelta",
    "ToolCallStarted",
    "ToolInputAvailable",
    "ToolOutputAvailable",
    "TokenUsage",
]

# --- テキスト ---


@dataclass(frozen=True)
class TextDelta:
    """LLMが生成したテキストの差分イベント"""

    content: str


# --- 図 ---


@dataclass(frozen=True)
class FigureDrawing:
    """図を書き始めてから見直し終えるまでの間かどうか（UI: 「図を検証中...」）。この間は、図とその後の本文は流れない"""

    drawing: bool


# --- 推論（Reasoning） ---


@dataclass(frozen=True)
class ReasoningStarted:
    """推論ブロック開始イベント（UI: 「考え中...」表示開始）"""

    id: str


@dataclass(frozen=True)
class ReasoningCompleted:
    """推論ブロック完了イベント（UI: 「考え中...」表示終了）"""

    id: str
    content: str = ""  # 集約済み推論テキスト（永続化用）


# --- ツール呼び出し ---


@dataclass(frozen=True)
class ToolCallStarted:
    """ツール呼び出し開始イベント（UI: 「教材を検索中...」等の表示開始）"""

    tool_call_id: str
    tool_name: str


@dataclass(frozen=True)
class ToolInputAvailable:
    """ツール入力確定イベント（折りたたみ展開時の入力パラメータ表示用）"""

    tool_call_id: str
    tool_name: str
    input: dict[str, Any]


@dataclass(frozen=True)
class ToolOutputAvailable:
    """ツール実行完了イベント（UI: ステータス完了表示 + 折りたたみ展開時の結果表示用）"""

    tool_call_id: str
    output: dict[str, Any]


# --- トークン使用量 ---


@dataclass(frozen=True)
class TokenUsage:
    """LLM呼び出しのトークン使用量イベント（UI非表示。呼び出し側のレート制限・コスト集計用）

    レスポンス確定後に stream_response の最後で1回だけ yield される。
    """

    input_tokens: int
    output_tokens: int


type ChatEngineEvent = (
    TextDelta
    | FigureDrawing
    | SourceDocument
    | ReasoningStarted
    | ReasoningCompleted
    | ToolCallStarted
    | ToolInputAvailable
    | ToolOutputAvailable
    | TokenUsage
)
