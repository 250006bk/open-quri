"""AgentSettings - アプリケーション設定"""

from pydantic_settings import BaseSettings


class AgentSettings(BaseSettings):
    """アプリケーション設定"""

    openai_api_key: str = ""
    answer_agent_model_name: str = ""
    index_db_path: str = "data/index.sqlite"
    chat_db_path: str = "data/chat.sqlite"
    materials_dir: str = "data/materials"
    public_base_url: str = "http://localhost:8001"
    cors_origins: str = "http://localhost:5173"

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}
