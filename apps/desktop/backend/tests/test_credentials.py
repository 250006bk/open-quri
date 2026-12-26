"""ChatGPT の資格情報を、メインプロセスに預けて読み書きすることのテスト"""

import asyncio
import json
import os
import subprocess
import sys
from dataclasses import asdict
from pathlib import Path
from typing import Any

import pytest
from pydantic_ai.exceptions import UserError
from pydantic_ai.providers.openai_chatgpt import OpenAIChatGPTCredentials, OpenAIChatGPTOAuthFlow

from quri_desktop_backend import server
from quri_desktop_backend.credentials import ChatGPTConnection, ChatGPTCredentialStore

from .fake_main_process import FakeMainProcess

CREDENTIALS = OpenAIChatGPTCredentials(
    client_id="client-1",
    access_token="access-1",
    refresh_token="refresh-1",
    id_token="id-1",
    scope="openid chatgpt.tokens.use.direct",
)


@pytest.fixture
def main_process(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> FakeMainProcess:
    monkeypatch.setenv("QURI_DESKTOP_DATA_DIR", str(tmp_path))
    main = FakeMainProcess()
    monkeypatch.setattr(server, "_emit", main.receive)
    return main


async def _connection(backend: server.Backend) -> str | None:
    events: list[dict[str, Any]] = []
    await backend.status(events.append, {})
    return events[-1]["connection"]


def test_login_hands_credentials_to_main_process_and_writes_no_file(
    main_process: FakeMainProcess, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    """サインインすると資格情報をメインプロセスに預け、バックエンドはファイルに書かない"""

    async def finish(_flow: OpenAIChatGPTOAuthFlow) -> OpenAIChatGPTCredentials:
        return CREDENTIALS

    async def port_is_free(_uri: str) -> None:
        return None

    monkeypatch.setattr(OpenAIChatGPTOAuthFlow, "exchange_code_from_callback", finish)
    monkeypatch.setattr(server, "_wait_for_callback_port", port_is_free)
    backend = main_process.backend

    async def scenario() -> tuple[str | None, str | None, str | None]:
        before = await _connection(backend)
        await backend.login(lambda _event: None, {})
        after_login = await _connection(backend)
        await backend.disconnect(lambda _event: None, {})
        return before, after_login, await _connection(backend)

    assert asyncio.run(scenario()) == (None, "chatgpt", None)
    assert main_process.stored == {}
    written = [p.read_text(encoding="utf-8") for p in tmp_path.rglob("*") if p.is_file()]
    assert not [text for text in written if "refresh-1" in text]


def test_next_login_reuses_issued_client_id(main_process: FakeMainProcess) -> None:
    """2 回目のサインインでは、前に発行された client_id を使う"""
    backend = main_process.backend

    async def scenario() -> str:
        main_process.stored["chatgpt-credentials"] = json.dumps(asdict(CREDENTIALS))
        events: list[dict[str, Any]] = []
        login = asyncio.create_task(backend.login(events.append, {}))
        while not events:
            await asyncio.sleep(0.01)
        login.cancel()
        await asyncio.wait([login])
        return events[0]["url"]

    assert "client_id=client-1" in asyncio.run(asyncio.wait_for(scenario(), 10))


@pytest.mark.parametrize("stored", ["{", "1", '{"unknown_field": "x"}'])
def test_malformed_credentials_do_not_block_status_and_login(
    main_process: FakeMainProcess, stored: str
) -> None:
    """預けた資格情報の形が合わなくても、接続していないものとして、サインインを始められる"""
    backend = main_process.backend
    main_process.stored["chatgpt-credentials"] = stored

    async def scenario() -> tuple[str | None, str]:
        connection = await _connection(backend)
        events: list[dict[str, Any]] = []
        login = asyncio.create_task(backend.login(events.append, {}))
        while not events and not login.done():
            await asyncio.sleep(0.01)
        login.cancel()
        await asyncio.wait([login])
        return connection, events[0]["event"]

    assert asyncio.run(asyncio.wait_for(scenario(), 10)) == (None, "open_url")


def test_connection_returns_what_was_saved() -> None:
    """更新されたトークンを預け、同じ中身を読み戻す"""
    saved: list[str | None] = [None]

    async def read() -> str | None:
        return saved[-1]

    connection = ChatGPTConnection(ChatGPTCredentialStore(read=read, write=saved.append))

    async def scenario() -> OpenAIChatGPTCredentials:
        with pytest.raises(UserError, match="接続していません"):
            await connection.load()
        await connection.save(CREDENTIALS)
        return await connection.load()

    assert asyncio.run(scenario()) == CREDENTIALS


def test_startup_deletes_credentials_left_in_plaintext(tmp_path: Path) -> None:
    """起動すると、以前の版が暗号化せずに残した資格情報を消し、ほかのファイルは残す"""
    plaintext = tmp_path / "chatgpt-credentials.json"
    plaintext.write_text(json.dumps({"refresh_token": "refresh-1"}), encoding="utf-8")
    # 書いている途中で落ちると残る一時ファイル
    unfinished = tmp_path / ".chatgpt-credentials.json.ab12"
    unfinished.write_text(json.dumps({"refresh_token": "refresh-0"}), encoding="utf-8")
    host_id = tmp_path / "host_id"
    host_id.write_text("urn:uuid:1", encoding="utf-8")

    subprocess.run(
        [sys.executable, "-m", "quri_desktop_backend.cli", "serve"],
        input=b"",
        check=True,
        timeout=60,
        env=os.environ | {"QURI_DESKTOP_DATA_DIR": str(tmp_path)},
        capture_output=True,
    )

    assert not plaintext.exists()
    assert not unfinished.exists()
    assert host_id.exists()
