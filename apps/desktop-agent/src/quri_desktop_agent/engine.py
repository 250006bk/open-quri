"""ChatGPT のプランで動く chat-core のエージェントを組み立てる

モデルは QURI_DESKTOP_MODEL（既定 gpt-6.1-sol。ChatGPT のプラン経由では gpt-5.4 は使えない）で変えられる。
"""

import os

from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai_chatgpt import OpenAIChatGPTOAuthFlow, OpenAIChatGPTProvider
from quri_chat_core.domain.value_objects.resolved_scope import ResolvedScope
from quri_chat_core.infrastructure.pydantic_ai_engine import PydanticAIChatEngine
from quri_chat_core.retriever import build_retrieval_tool_factory

from quri_desktop_agent.credentials import (
    FileCredentialStore,
    default_data_dir,
    load_or_create_host_id,
)
from quri_desktop_agent.stub_retriever import StubRetriever

APP_NAME = "Quri Desktop (dev)"
_DEFAULT_MODEL = "gpt-6.1-sol"

# 検証では講義を 1 つに固定する（教材検索も StubRetriever の講義スライドだけを返す）
STUB_SCOPE = ResolvedScope(
    course_slug="llm-2026",
    course_name="大規模言語モデル講座",
    lecture_slug="lecture-03",
    lecture_name="第3回 Transformer",
)


def credential_store() -> FileCredentialStore:
    return FileCredentialStore(default_data_dir() / "chatgpt-credentials.json")


def model_name() -> str:
    return os.environ.get("QURI_DESKTOP_MODEL", _DEFAULT_MODEL)


def create_login_flow(store: FileCredentialStore) -> OpenAIChatGPTOAuthFlow:
    # 2 回目以降は、前回のサインインで発行された client_id を使い回す
    previous = store.read() if store.exists() else None
    return OpenAIChatGPTOAuthFlow(
        app_name=APP_NAME,
        host_id=load_or_create_host_id(default_data_dir()),
        client_id=previous.client_id if previous else None,
    )


def create_engine(store: FileCredentialStore) -> PydanticAIChatEngine:
    model = OpenAIResponsesModel(
        model_name(), provider=OpenAIChatGPTProvider(credential_source=store)
    )
    return PydanticAIChatEngine(
        model=model,
        tool_factories=[
            build_retrieval_tool_factory(
                StubRetriever(),
                tool_name="keyword_search",
                description="Search the course materials.\n\nArgs:\n    query: Search keywords.",
            )
        ],
    )
