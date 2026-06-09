"""quri-agent-core - Quri の RAG チャットエンジン公開コア

本家 quri の chat engine（LLM オーケストレーション、ストリーミング、
ツール呼び出し、出典収集）のコピーと、検索を差し替えるための公開境界
（`Retriever`）を提供する。

主要な公開 API:

- `ChatEngine` / `ChatEngineEvent`: アプリケーション層から見たエンジンの抽象
- `PydanticAIChatEngine`: pydantic-ai による実装
- `Retriever` / `build_retrieval_tool_factory`: 検索コンポーネントの公開境界
- `RetrievedBlock` / `SourceDocument`: 検索結果と出典の型
- `create_openai_model` / `OpenAICredentials` / `ModelPolicy`: モデル構築
- `domain.chat`: Thread / Sequence / Message のドメインモデルと
  `ThreadRepository` Protocol（永続化アダプタは利用側が実装する）
"""

from quri_agent_core.app.chat_engine import ChatEngine
from quri_agent_core.app.chat_engine_event import ChatEngineEvent
from quri_agent_core.domain.chat.model_policy import ModelPolicy
from quri_agent_core.domain.chat.retrieval import RetrievedBlock
from quri_agent_core.domain.chat.value_objects.resolved_scope import ResolvedScope
from quri_agent_core.domain.chat.value_objects.source_document import SourceDocument
from quri_agent_core.infra.chat.agent_factory import DEFAULT_USAGE_LIMITS, create_openai_model
from quri_agent_core.infra.chat.pydantic_ai_engine import PydanticAIChatEngine
from quri_agent_core.infra.config import (
    OpenAICredentials,
    build_async_openai_client,
    build_openai_provider,
)
from quri_agent_core.retriever import Retriever, build_retrieval_tool_factory

__all__ = [
    "DEFAULT_USAGE_LIMITS",
    "ChatEngine",
    "ChatEngineEvent",
    "ModelPolicy",
    "OpenAICredentials",
    "PydanticAIChatEngine",
    "ResolvedScope",
    "RetrievedBlock",
    "Retriever",
    "SourceDocument",
    "build_async_openai_client",
    "build_openai_provider",
    "build_retrieval_tool_factory",
    "create_openai_model",
]
