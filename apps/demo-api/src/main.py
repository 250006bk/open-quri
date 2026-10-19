"""Composition Root - アプリケーションエントリーポイント"""

import sqlite3
from pathlib import Path

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from quri_chat_core.application.chat_engine import ChatEngine
from quri_chat_core.domain.model_policy import ModelPolicy
from quri_chat_core.infrastructure.agent_factory import DEFAULT_USAGE_LIMITS, create_openai_model
from quri_chat_core.infrastructure.config import OpenAICredentials, build_async_openai_client
from quri_chat_core.retriever import build_retrieval_tool_factory

from src.application.chat import ChatUseCase
from src.config import AgentSettings
from src.infrastructure.catalog_query_service import CatalogQueryService
from src.infrastructure.chat_db import init_chat_db
from src.infrastructure.embeddings import OpenAIEmbedder
from src.infrastructure.index_db import connect_index
from src.infrastructure.repositories.thread_repository import SqliteThreadRepository
from src.infrastructure.retrieval.sqlite_retriever import (
    SqliteKeywordRetriever,
    SqliteVectorRetriever,
)
from src.presentation.rest.courses import router as courses_router
from src.presentation.rest.health import router as health_router
from src.presentation.rest.messages import router as messages_router
from src.presentation.rest.quiz import router as quiz_router
from src.presentation.rest.threads import router as threads_router
from src.presentation.rest.users import router as users_router
from src.presentation.streaming.chat import router as chat_router


def validate_settings(settings: AgentSettings) -> None:
    """起動時設定検証

    Raises:
        RuntimeError: 必須設定が未設定の場合
    """
    if not settings.openai_api_key:
        raise RuntimeError(
            "OPENAI_API_KEY が設定されていません。\n"
            ".env ファイルに以下を設定してください:\n"
            "  OPENAI_API_KEY=<your-openai-api-key>"
        )
    if not settings.answer_agent_model_name:
        raise RuntimeError(
            "ANSWER_AGENT_MODEL_NAME が設定されていません。\n"
            ".env ファイルに以下を設定してください:\n"
            "  ANSWER_AGENT_MODEL_NAME=<model-name>  # 例: gpt-5.4（matsuolab/quri の MVP 推奨値）"
        )


def create_app(
    settings: AgentSettings | None = None,
    *,
    chat_engine: ChatEngine | None = None,
    index_conn: sqlite3.Connection | None = None,
) -> FastAPI:
    """FastAPI アプリを生成する。

    Args:
        settings: 設定。None の場合は AgentSettings() で環境変数・.env から読み込む。
        chat_engine: テスト用フェイクエンジン。None の場合は PydanticAIChatEngine を生成。
        index_conn: テスト用索引コネクション。None の場合は settings.index_db_path から接続。

    Raises:
        RuntimeError: OPENAI_API_KEY / ANSWER_AGENT_MODEL_NAME が未設定
        IndexNotFoundError: index.sqlite が見つからない
    """
    if settings is None:
        settings = AgentSettings()

    validate_settings(settings)

    # 索引 DB 接続
    _index_conn: sqlite3.Connection
    if index_conn is not None:
        _index_conn = index_conn
    else:
        _index_conn = connect_index(Path(settings.index_db_path))  # IndexNotFoundError を伝播

    # チャット DB 初期化
    chat_conn = init_chat_db(Path(settings.chat_db_path))

    # インフラ層の構築
    catalog_service = CatalogQueryService(_index_conn, public_base_url=settings.public_base_url)
    thread_repo = SqliteThreadRepository(chat_conn)

    # エンジン構築（テスト時は注入されたエンジンを使用）
    if chat_engine is None:
        creds = OpenAICredentials(api_key=settings.openai_api_key)
        policy = ModelPolicy(answer_agent_model_name=settings.answer_agent_model_name)
        model = create_openai_model(policy, creds)
        openai_client = build_async_openai_client(creds)
        embedder = OpenAIEmbedder(client=openai_client)
        # ツール名・説明は matsuolab/quri の検索ツール（keyword_search_tool / material_search_tool）と同一にする
        keyword_factory = build_retrieval_tool_factory(
            SqliteKeywordRetriever(_index_conn),
            tool_name="keyword_search",
            description=(
                "Search course materials by keyword using ILIKE matching.\n\n"
                "Args:\n"
                "    query: Space-separated keywords. Wrap multi-word phrases in double quotes "
                'to keep them together, e.g. `"Fast R-CNN" perceptron "machine learning"`. '
                "Each token is matched independently with OR logic.\n"
            ),
        )
        vector_factory = build_retrieval_tool_factory(
            SqliteVectorRetriever(_index_conn, embedder),
            tool_name="vector_search",
            description=(
                "Search course materials by semantic similarity.\n\nArgs:\n    query: Search query\n"
            ),
        )
        from quri_chat_core.infrastructure.pydantic_ai_engine import PydanticAIChatEngine

        chat_engine = PydanticAIChatEngine(
            model=model,
            tool_factories=[keyword_factory, vector_factory],
            usage_limits=DEFAULT_USAGE_LIMITS,
        )

    # アプリケーション層の構築
    use_case = ChatUseCase(thread_repo, chat_engine, catalog_service)

    # FastAPI アプリ生成
    app = FastAPI(title="Quri Agent API", version="0.1.0")

    @app.exception_handler(RequestValidationError)
    async def request_validation_error_handler(
        _request: Request, exc: RequestValidationError
    ) -> JSONResponse:
        detail = "; ".join(
            f"{'.'.join(str(part) for part in error['loc'])}: {error['msg']}"
            for error in exc.errors()
        )
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            content={"detail": detail},
        )

    # CORS 設定
    cors_origins = [o.strip() for o in settings.cors_origins.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # 静的ファイルのマウント（教材ファイル配信）
    materials_path = Path(settings.materials_dir)
    if materials_path.exists():
        app.mount(
            "/static/materials",
            StaticFiles(directory=str(materials_path)),
            name="materials",
        )

    # アプリ状態への格納
    app.state.thread_repo = thread_repo
    app.state.catalog_service = catalog_service
    app.state.chat_use_case = use_case
    app.state.settings = settings
    app.state.chat_conn = chat_conn
    app.state.index_conn = _index_conn

    # ルーターの登録
    app.include_router(health_router)
    app.include_router(users_router)
    app.include_router(courses_router)
    app.include_router(threads_router)
    app.include_router(messages_router)
    app.include_router(quiz_router)
    app.include_router(chat_router)

    return app


# エントリーポイント（uvicorn ファクトリモード）
# 実際の起動は: uv run uvicorn "src.main:create_app" --factory --reload --port 8001
# テスト時は conftest.py で create_app(settings, chat_engine=fake, index_conn=conn) を直接呼ぶ。
