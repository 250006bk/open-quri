"""チャットストリームイベント型定義

ChatUseCase が yield する、プレゼンテーション（SSE）へのマッピング元となるイベント。
ChatEngineEvent（エンジン層の生イベント）を use-case が解釈し、スレッド確定
（ThreadConfirmed）や完了（StreamCompleted）を加えた UI 向けの粒度に再構成したもの。

契約（py_models）には依存しない。SSE 契約へのマッピングは別パッケージの
quri_chat_presentation_adapters.sse_chat_serializer が担う（core を契約非依存に保つため）。
"""

from dataclasses import dataclass
from typing import Any

from quri_chat_core.domain.value_objects.message_id import MessageId
from quri_chat_core.domain.value_objects.sequence_id import SequenceId
from quri_chat_core.domain.value_objects.source_document import SourceDocument
from quri_chat_core.domain.value_objects.thread_id import ThreadId

__all__ = [
    "ChatEvent",
    "ReasoningEndEvent",
    "ReasoningStartEvent",
    "StreamCompleted",
    "TextDeltaEvent",
    "ThreadConfirmed",
    "ToolInputAvailableEvent",
    "ToolInputStartEvent",
    "ToolOutputAvailableEvent",
]


@dataclass(frozen=True)
class ThreadConfirmed:
    """スレッド確定イベント"""

    thread_id: ThreadId


@dataclass(frozen=True)
class TextDeltaEvent:
    """テキスト差分イベント"""

    content: str


@dataclass(frozen=True)
class ReasoningStartEvent:
    """推論開始イベント"""

    id: str


@dataclass(frozen=True)
class ReasoningEndEvent:
    """推論終了イベント"""

    id: str


@dataclass(frozen=True)
class ToolInputStartEvent:
    """ツール呼び出し開始イベント"""

    tool_call_id: str
    tool_name: str


@dataclass(frozen=True)
class ToolInputAvailableEvent:
    """ツール入力確定イベント"""

    tool_call_id: str
    tool_name: str
    input: dict[str, Any]


@dataclass(frozen=True)
class ToolOutputAvailableEvent:
    """ツール実行完了イベント"""

    tool_call_id: str
    output: dict[str, Any]


@dataclass(frozen=True)
class StreamCompleted:
    """ストリーム完了イベント"""

    message_id: MessageId
    sequence_id: SequenceId
    citations: tuple[SourceDocument, ...]


type ChatEvent = (
    ThreadConfirmed
    | TextDeltaEvent
    | ReasoningStartEvent
    | ReasoningEndEvent
    | ToolInputStartEvent
    | ToolInputAvailableEvent
    | ToolOutputAvailableEvent
    | StreamCompleted
)
