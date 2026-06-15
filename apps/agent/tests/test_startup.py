"""起動時設定検証のテスト"""

import sqlite3

import pytest

from src.config import AgentSettings
from src.infrastructure.index_db import IndexNotFoundError
from src.main import create_app, validate_settings


class TestValidateSettings:
    """validate_settings 関数の単体テスト"""

    def test_OPENAI_API_KEY未設定ではRuntimeErrorが発生する(self) -> None:
        settings = AgentSettings(
            openai_api_key="",
            answer_agent_model_name="gpt-4o",
        )
        with pytest.raises(RuntimeError) as exc_info:
            validate_settings(settings)
        assert "OPENAI_API_KEY" in str(exc_info.value)
        assert ".env" in str(exc_info.value)

    def test_ANSWER_AGENT_MODEL_NAME未設定ではRuntimeErrorが発生する(self) -> None:
        settings = AgentSettings(
            openai_api_key="sk-valid-key",
            answer_agent_model_name="",
        )
        with pytest.raises(RuntimeError) as exc_info:
            validate_settings(settings)
        assert "ANSWER_AGENT_MODEL_NAME" in str(exc_info.value)
        assert ".env" in str(exc_info.value)

    def test_両方設定されていれば例外なし(self) -> None:
        settings = AgentSettings(
            openai_api_key="sk-valid-key",
            answer_agent_model_name="gpt-4o",
        )
        validate_settings(settings)  # 例外なし


class TestCreateAppStartupValidation:
    """create_app の起動時設定検証テスト"""

    def test_OPENAI_API_KEY未設定では起動に失敗する(self, tmp_path) -> None:
        settings = AgentSettings(
            openai_api_key="",
            answer_agent_model_name="gpt-4o",
            index_db_path=str(tmp_path / "index.sqlite"),
            chat_db_path=str(tmp_path / "chat.sqlite"),
        )
        with pytest.raises(RuntimeError) as exc_info:
            create_app(settings)
        assert "OPENAI_API_KEY" in str(exc_info.value)

    def test_MODEL_NAME未設定では起動に失敗する(self, tmp_path) -> None:
        settings = AgentSettings(
            openai_api_key="sk-valid",
            answer_agent_model_name="",
            index_db_path=str(tmp_path / "index.sqlite"),
            chat_db_path=str(tmp_path / "chat.sqlite"),
        )
        with pytest.raises(RuntimeError) as exc_info:
            create_app(settings)
        assert "ANSWER_AGENT_MODEL_NAME" in str(exc_info.value)

    def test_INDEX_SQLITEが存在しない場合はIndexNotFoundErrorが伝播する(self, tmp_path) -> None:
        settings = AgentSettings(
            openai_api_key="sk-valid",
            answer_agent_model_name="gpt-4o",
            index_db_path=str(tmp_path / "nonexistent.sqlite"),
            chat_db_path=str(tmp_path / "chat.sqlite"),
        )
        with pytest.raises(IndexNotFoundError):
            create_app(settings)

    def test_フェイクエンジンとindex_connを注入すると起動できる(
        self,
        agent_settings: AgentSettings,
        index_conn: sqlite3.Connection,
    ) -> None:
        """fake engine + index_conn があれば OPENAI_API_KEY があれば起動できる。"""
        from tests.conftest import FakeChatEngine

        app = create_app(agent_settings, chat_engine=FakeChatEngine(), index_conn=index_conn)
        assert app is not None
