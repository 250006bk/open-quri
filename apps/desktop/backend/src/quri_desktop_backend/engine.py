"""ChatGPT のプランへのサインインと、回答するモデルの設定

モデルは QURI_DESKTOP_MODEL（既定 gpt-6.1-sol。ChatGPT のプラン経由では gpt-5.4 は使えない）で変えられる。
"""

import os

from pydantic_ai.providers.openai_chatgpt import OpenAIChatGPTOAuthFlow

from quri_desktop_backend.credentials import (
    FileCredentialStore,
    default_data_dir,
    load_or_create_host_id,
)

APP_NAME = "Quri Desktop (dev)"
_DEFAULT_MODEL = "gpt-6.1-sol"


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
