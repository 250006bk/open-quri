"""ChatGPT へのサインインの設定のテスト"""

from pathlib import Path
from urllib.parse import parse_qs, urlparse

import pytest

from quri_desktop_backend.engine import create_login_flow, credential_store


def test_first_sign_in_sends_distributed_app_name(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """初めてのサインインでは、配布するアプリの名前を ChatGPT に伝える"""
    monkeypatch.setenv("QURI_DESKTOP_DATA_DIR", str(tmp_path))

    url = create_login_flow(credential_store()).authorization_url()

    assert parse_qs(urlparse(url).query)["agent_name_hint"] == ["Quri Desktop"]
