"""AI への接続（ChatGPT のプランか OpenAI の API キー）を切り替えることのテスト（OpenAI には接続しない）"""

import asyncio
import base64
import json
from collections.abc import Awaitable, Callable
from dataclasses import asdict, replace
from pathlib import Path
from typing import Any

import httpx2
import pytest
from openai import AsyncOpenAI
from pydantic_ai import Agent
from pydantic_ai.exceptions import ModelHTTPError, UserError
from pydantic_ai.models.openai import OpenAIResponsesModel
from pydantic_ai.providers.openai_chatgpt import OpenAIChatGPTCredentials, OpenAIChatGPTOAuthFlow

from quri_desktop_backend import server

from .fake_main_process import FakeMainProcess

CREDENTIALS = OpenAIChatGPTCredentials(
    client_id="client-1",
    access_token="access-1",
    refresh_token="refresh-1",
    id_token="id-1",
    scope="openid chatgpt.tokens.use.direct",
)
SIGNED_IN = {"chatgpt-credentials": json.dumps(asdict(CREDENTIALS))}


@pytest.fixture
def main_process(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> FakeMainProcess:
    monkeypatch.setenv("QURI_DESKTOP_DATA_DIR", str(tmp_path))
    main = FakeMainProcess()
    monkeypatch.setattr(server, "_emit", main.receive)
    return main


@pytest.fixture
def checked_keys(monkeypatch: pytest.MonkeyPatch) -> list[str]:
    """OpenAI が使えると答えたことにし、確かめたキーを並べる"""
    keys: list[str] = []

    async def accept(client: AsyncOpenAI, *, model: str) -> None:
        keys.append(client.api_key)

    monkeypatch.setattr(server, "check_api_key", accept)
    return keys


async def _last_event(
    method: Callable[[server.Emit, dict[str, Any]], Awaitable[None]], **params: str
) -> dict[str, Any]:
    events: list[dict[str, Any]] = []
    await method(events.append, params)
    return events[-1]


async def _key_of(backend: server.Backend) -> str:
    model = await backend.connection.model()
    assert isinstance(model, OpenAIResponsesModel)
    return model.client.api_key


def test_api_key_is_checked_then_stored_and_used_for_answers(
    main_process: FakeMainProcess, checked_keys: list[str]
) -> None:
    """貼り付けで付いた空白を除いて確かめ、メインプロセスに預け、回答に使う"""
    backend = main_process.backend

    async def scenario() -> tuple[dict[str, Any], dict[str, Any], str]:
        connected = await _last_event(backend.connect_api_key, api_key=" sk-test-1\n")
        return connected, await _last_event(backend.status), await _key_of(backend)

    connected, status, used = asyncio.run(scenario())

    assert checked_keys == ["sk-test-1"]
    assert main_process.stored == {"openai-api-key": "sk-test-1"}
    assert connected["connection"] == status["connection"] == "api_key"
    assert used == "sk-test-1"


def test_api_key_replaces_chatgpt(main_process: FakeMainProcess, checked_keys: list[str]) -> None:
    """API キーで接続すると、ChatGPT の資格情報は残さない（接続は 1 つだけ）"""
    main_process.stored = dict(SIGNED_IN)

    asyncio.run(_last_event(main_process.backend.connect_api_key, api_key="sk-test-1"))

    assert main_process.stored == {"openai-api-key": "sk-test-1"}


def test_rejected_api_key_keeps_current_connection(
    main_process: FakeMainProcess, monkeypatch: pytest.MonkeyPatch
) -> None:
    """使えないキーは預けず、今の接続を残す"""

    async def reject(_client: AsyncOpenAI, *, model: str) -> None:
        raise UserError("使えないキー")

    monkeypatch.setattr(server, "check_api_key", reject)
    main_process.stored = dict(SIGNED_IN)

    connecting = _last_event(main_process.backend.connect_api_key, api_key="sk-bad")
    with pytest.raises(UserError, match="使えないキー"):
        asyncio.run(connecting)

    assert main_process.stored == SIGNED_IN


@pytest.mark.parametrize("text", ["", "  ", "ｓｋ－ｔｅｓｔ", "sk-1 sk-2"])
def test_text_that_cannot_be_api_key_is_rejected_before_asking_openai(
    main_process: FakeMainProcess, checked_keys: list[str], text: str
) -> None:
    """空、全角、2 つ続けて貼ったものは、OpenAI に送らずに断る"""
    connecting = _last_event(main_process.backend.connect_api_key, api_key=text)
    with pytest.raises(UserError, match="API キー"):
        asyncio.run(connecting)

    assert checked_keys == []


def test_chatgpt_replaces_api_key(
    main_process: FakeMainProcess, monkeypatch: pytest.MonkeyPatch
) -> None:
    """ChatGPT にサインインすると、API キーは残さず、料金のかかるキーで答え続けない"""

    async def finish(_flow: OpenAIChatGPTOAuthFlow) -> OpenAIChatGPTCredentials:
        return CREDENTIALS

    async def port_is_free(_uri: str) -> None:
        return None

    monkeypatch.setattr(OpenAIChatGPTOAuthFlow, "exchange_code_from_callback", finish)
    monkeypatch.setattr(server, "_wait_for_callback_port", port_is_free)
    main_process.stored = {"openai-api-key": "sk-test-1"}

    status = asyncio.run(_last_event(main_process.backend.login))

    assert status["connection"] == "chatgpt"
    assert main_process.stored == SIGNED_IN


def test_api_key_stops_waiting_chatgpt_login(
    main_process: FakeMainProcess, checked_keys: list[str], approve: asyncio.Event
) -> None:
    """サインインを待つ間に API キーで接続したら、サインインを止める（あとから接続を入れ替えない）"""
    backend = main_process.backend

    async def scenario() -> bool:
        login = await _start_login(backend)
        await _last_event(backend.connect_api_key, api_key="sk-test-1")
        return login.cancelled()

    assert asyncio.run(asyncio.wait_for(scenario(), 10))


def test_disconnect_removes_api_key(main_process: FakeMainProcess) -> None:
    """接続を解除すると、預けたキーを消し、質問には接続を求める"""
    main_process.stored = {"openai-api-key": "sk-test-1"}
    backend = main_process.backend

    async def scenario() -> dict[str, Any]:
        status = await _last_event(backend.disconnect)
        with pytest.raises(UserError, match="接続していません"):
            await backend.connection.model()
        return status

    assert asyncio.run(scenario())["connection"] is None
    assert main_process.stored == {}


@pytest.fixture
def sign_in(monkeypatch: pytest.MonkeyPatch) -> Callable[..., Awaitable[None]]:
    """渡した資格情報で、ChatGPT へのサインインを終わらせる"""

    async def port_is_free(_uri: str) -> None:
        return None

    monkeypatch.setattr(server, "_wait_for_callback_port", port_is_free)

    async def finish_with(backend: server.Backend, credentials: OpenAIChatGPTCredentials) -> None:
        async def finish(_flow: OpenAIChatGPTOAuthFlow) -> OpenAIChatGPTCredentials:
            return credentials

        monkeypatch.setattr(OpenAIChatGPTOAuthFlow, "exchange_code_from_callback", finish)
        await backend.login(lambda _event: None, {})

    return finish_with


@pytest.mark.parametrize("between", ["disconnect", "connect_api_key"])
def test_next_chatgpt_sign_in_does_not_answer_with_previous_account(
    main_process: FakeMainProcess,
    checked_keys: list[str],
    sign_in: Callable[..., Awaitable[None]],
    monkeypatch: pytest.MonkeyPatch,
    between: str,
) -> None:
    """接続を替えてから別のアカウントでサインインすると、起動し直さなくても新しいアカウントで答える"""
    used: list[str] = []

    async def refuse(
        _transport: httpx2.AsyncHTTPTransport, request: httpx2.Request
    ) -> httpx2.Response:
        used.append(request.headers["authorization"])
        return httpx2.Response(400, json={"error": {"message": "ここまで届けばよい"}})

    monkeypatch.setattr(httpx2.AsyncHTTPTransport, "handle_async_request", refuse)
    backend = main_process.backend

    async def ask() -> None:
        agent = Agent(await backend.connection.model())
        with pytest.raises(ModelHTTPError):
            await agent.run("質問")

    async def scenario() -> None:
        await sign_in(backend, CREDENTIALS)
        await ask()
        await _last_event(getattr(backend, between), api_key="sk-test-1")
        await sign_in(backend, replace(CREDENTIALS, access_token="access-2"))
        await ask()

    asyncio.run(asyncio.wait_for(scenario(), 10))

    assert used == ["Bearer access-1", "Bearer access-2"]


@pytest.mark.parametrize("finished_first", ["disconnect", "chatgpt"])
def test_slow_key_check_does_not_replace_what_user_did_meanwhile(
    main_process: FakeMainProcess,
    sign_in: Callable[..., Awaitable[None]],
    monkeypatch: pytest.MonkeyPatch,
    finished_first: str,
) -> None:
    """キーを確かめる間に解除やサインインを済ませたら、あとから料金のかかるキーに替えない"""
    checking = asyncio.Event()

    async def never_answers(_client: AsyncOpenAI, *, model: str) -> None:
        checking.set()
        await asyncio.Event().wait()

    monkeypatch.setattr(server, "check_api_key", never_answers)
    backend = main_process.backend

    async def scenario() -> bool:
        connecting = asyncio.create_task(_last_event(backend.connect_api_key, api_key="sk-1"))
        await checking.wait()
        if finished_first == "disconnect":
            await _last_event(backend.disconnect)
        else:
            await sign_in(backend, CREDENTIALS)
        return connecting.cancelled()

    assert asyncio.run(asyncio.wait_for(scenario(), 10))
    assert "openai-api-key" not in main_process.stored


def test_new_key_check_stops_previous_one(
    main_process: FakeMainProcess, monkeypatch: pytest.MonkeyPatch
) -> None:
    """別のキーで接続したら、前に確かめ始めたキーがあとから接続を入れ替えない"""
    checking = asyncio.Event()

    async def first_never_answers(client: AsyncOpenAI, *, model: str) -> None:
        if client.api_key == "sk-first":
            checking.set()
            await asyncio.Event().wait()

    monkeypatch.setattr(server, "check_api_key", first_never_answers)
    backend = main_process.backend

    async def scenario() -> bool:
        first = asyncio.create_task(_last_event(backend.connect_api_key, api_key="sk-first"))
        await checking.wait()
        await _last_event(backend.connect_api_key, api_key="sk-second")
        return first.cancelled()

    assert asyncio.run(asyncio.wait_for(scenario(), 10))
    assert main_process.stored == {"openai-api-key": "sk-second"}


def test_sign_in_without_plan_usage_leaves_key_check_running(
    main_process: FakeMainProcess,
    sign_in: Callable[..., Awaitable[None]],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """プランの利用を許可しなかったサインインは接続にならないので、確かめているキーで接続する"""
    checking = asyncio.Event()
    answer = asyncio.Event()

    async def answers_later(_client: AsyncOpenAI, *, model: str) -> None:
        checking.set()
        await answer.wait()

    monkeypatch.setattr(server, "check_api_key", answers_later)
    backend = main_process.backend

    async def scenario() -> dict[str, Any]:
        connecting = asyncio.create_task(_last_event(backend.connect_api_key, api_key="sk-1"))
        await checking.wait()
        await sign_in(backend, replace(CREDENTIALS, scope="openid"))
        answer.set()
        return await connecting

    assert asyncio.run(asyncio.wait_for(scenario(), 10))["connection"] == "api_key"


@pytest.fixture
def approve(monkeypatch: pytest.MonkeyPatch) -> asyncio.Event:
    """これを立てるまで、ブラウザでの承認を待たせる"""
    approved = asyncio.Event()

    async def port_is_free(_uri: str) -> None:
        return None

    async def finish_when_approved(_flow: OpenAIChatGPTOAuthFlow) -> OpenAIChatGPTCredentials:
        await approved.wait()
        return CREDENTIALS

    monkeypatch.setattr(server, "_wait_for_callback_port", port_is_free)
    monkeypatch.setattr(OpenAIChatGPTOAuthFlow, "exchange_code_from_callback", finish_when_approved)
    return approved


async def _start_login(backend: server.Backend) -> asyncio.Task[None]:
    """サインインを始め、ブラウザが開くまで進める"""
    opened: list[dict[str, Any]] = []
    login = asyncio.create_task(backend.login(opened.append, {}))
    while not opened:
        await asyncio.sleep(0)
    return login


def test_sign_in_started_during_key_check_wins_when_approved_later(
    main_process: FakeMainProcess, approve: asyncio.Event, monkeypatch: pytest.MonkeyPatch
) -> None:
    """キーを確かめる間に始めたサインインは、確認が先に終わっても続き、承認すると接続を替える"""
    checking = asyncio.Event()
    answer = asyncio.Event()

    async def answers_later(_client: AsyncOpenAI, *, model: str) -> None:
        checking.set()
        await answer.wait()

    monkeypatch.setattr(server, "check_api_key", answers_later)
    backend = main_process.backend

    async def scenario() -> tuple[str, str]:
        connecting = asyncio.create_task(_last_event(backend.connect_api_key, api_key="sk-1"))
        await checking.wait()
        login = await _start_login(backend)
        answer.set()
        before_approval = (await connecting)["connection"]
        approve.set()
        await login
        return before_approval, (await _last_event(backend.status))["connection"]

    assert asyncio.run(asyncio.wait_for(scenario(), 10)) == ("api_key", "chatgpt")
    assert main_process.stored == SIGNED_IN


def test_disconnect_stops_waiting_chatgpt_login(
    main_process: FakeMainProcess, approve: asyncio.Event
) -> None:
    """解除したら、待っているサインインがあとから接続しない"""
    backend = main_process.backend

    async def scenario() -> bool:
        login = await _start_login(backend)
        await _last_event(backend.disconnect)
        return login.cancelled()

    assert asyncio.run(asyncio.wait_for(scenario(), 10))
    assert main_process.stored == {}


OK_RESPONSE = {
    "id": "resp_1",
    "object": "response",
    "created_at": 0,
    "status": "completed",
    "model": "test-model",
    "output": [
        {
            "type": "message",
            "id": "msg_1",
            "role": "assistant",
            "status": "completed",
            "content": [{"type": "output_text", "text": "答え", "annotations": []}],
        }
    ],
    "parallel_tool_calls": True,
    "tool_choice": "auto",
    "tools": [],
}


def test_api_key_is_sent_only_to_openai(
    main_process: FakeMainProcess, monkeypatch: pytest.MonkeyPatch
) -> None:
    """ほかのツールのために OPENAI_BASE_URL があっても、確認でも回答でも、キーは OpenAI にだけ送る"""
    monkeypatch.setenv("OPENAI_BASE_URL", "https://other-service.invalid/v1")
    sent: list[tuple[str, str]] = []

    async def answer(
        _transport: httpx2.AsyncHTTPTransport, request: httpx2.Request
    ) -> httpx2.Response:
        sent.append((str(request.url), request.headers["authorization"]))
        return httpx2.Response(200, json=OK_RESPONSE)

    monkeypatch.setattr(httpx2.AsyncHTTPTransport, "handle_async_request", answer)
    backend = main_process.backend

    async def scenario() -> None:
        await _last_event(backend.connect_api_key, api_key="sk-test-1")
        await Agent(await backend.connection.model()).run("質問")

    asyncio.run(asyncio.wait_for(scenario(), 10))

    assert sent == [("https://api.openai.com/v1/responses", "Bearer sk-test-1")] * 2


def _expired_access_token() -> str:
    claims = base64.urlsafe_b64encode(json.dumps({"exp": 1}).encode()).decode().rstrip("=")
    return f"header.{claims}.signature"


ANOTHER_ACCOUNT = replace(CREDENTIALS, access_token="access-another")


@pytest.mark.parametrize(
    ("meanwhile", "stored"),
    [
        ("disconnect", {}),
        ("connect_api_key", {"openai-api-key": "sk-test-1"}),
        ("sign_in_again", {"chatgpt-credentials": json.dumps(asdict(ANOTHER_ACCOUNT))}),
    ],
)
def test_token_refresh_does_not_bring_back_replaced_chatgpt_connection(
    main_process: FakeMainProcess,
    checked_keys: list[str],
    sign_in: Callable[..., Awaitable[None]],
    monkeypatch: pytest.MonkeyPatch,
    meanwhile: str,
    stored: dict[str, str],
) -> None:
    """トークンの更新を待つ間に接続を解除するか替えたら、更新が終わっても前の接続の資格情報を預けない"""
    refreshing = asyncio.Event()
    refreshed = asyncio.Event()

    async def refresh_slowly(
        _transport: httpx2.AsyncHTTPTransport, request: httpx2.Request
    ) -> httpx2.Response:
        if request.url.host != "auth.openai.com":
            return httpx2.Response(400, json={"error": {"message": "ここまで届けばよい"}})
        refreshing.set()
        await refreshed.wait()
        return httpx2.Response(
            200,
            json={
                "access_token": "access-refreshed",
                "refresh_token": "refresh-refreshed",
                "id_token": "id-refreshed",
                "token_type": "Bearer",
                "expires_in": 3600,
                "scope": CREDENTIALS.scope,
            },
        )

    monkeypatch.setattr(httpx2.AsyncHTTPTransport, "handle_async_request", refresh_slowly)
    backend = main_process.backend

    async def scenario() -> None:
        await sign_in(backend, replace(CREDENTIALS, access_token=_expired_access_token()))
        model = await backend.connection.model()
        answering = asyncio.create_task(Agent(model).run("質問"))
        await refreshing.wait()
        if meanwhile == "sign_in_again":
            await sign_in(backend, ANOTHER_ACCOUNT)
        else:
            await _last_event(getattr(backend, meanwhile), api_key="sk-test-1")
        refreshed.set()
        with pytest.raises(ModelHTTPError):
            await answering

    asyncio.run(asyncio.wait_for(scenario(), 10))

    assert main_process.stored == stored


def test_model_from_before_sign_in_does_not_use_next_account(
    main_process: FakeMainProcess,
    sign_in: Callable[..., Awaitable[None]],
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """前の接続で受け取ったモデルを、サインインし直したあとで初めて使っても、新しいアカウントでは答えない"""

    async def refuse(
        _transport: httpx2.AsyncHTTPTransport, _request: httpx2.Request
    ) -> httpx2.Response:
        return httpx2.Response(400, json={"error": {"message": "ここまで届いてはいけない"}})

    monkeypatch.setattr(httpx2.AsyncHTTPTransport, "handle_async_request", refuse)
    backend = main_process.backend

    async def scenario() -> None:
        await sign_in(backend, CREDENTIALS)
        agent = Agent(await backend.connection.model())
        await sign_in(backend, replace(CREDENTIALS, access_token="access-2"))
        with pytest.raises(UserError, match="接続を解除したか、替えた"):
            await agent.run("質問")

    asyncio.run(asyncio.wait_for(scenario(), 10))


API_KEY_USED = {"openai-api-key": "sk-before"}


@pytest.mark.parametrize(
    ("stored", "switched_while_reading"),
    [
        (SIGNED_IN, "openai-api-key"),
        (SIGNED_IN, "chatgpt-credentials"),
        (API_KEY_USED, "openai-api-key"),
    ],
)
@pytest.mark.parametrize("switch", ["another_account", "another_key", "disconnect"])
def test_choosing_model_fails_when_connection_changes_meanwhile(
    main_process: FakeMainProcess,
    stored: dict[str, str],
    switched_while_reading: str,
    switch: str,
) -> None:
    """保存した情報を読む間に接続が替わったら、前の接続のモデルも、質問したときに選んでいなかった新しい接続のモデルも返さない"""
    main_process.stored = dict(stored)
    connection = main_process.backend.connection
    answer = main_process.receive

    def switch_after_answering(message: dict[str, Any]) -> None:
        answer(message)
        if message["event"] != "secret_load" or message["name"] != switched_while_reading:
            return
        match switch:
            case "another_account":
                connection.use_chatgpt(ANOTHER_ACCOUNT)
            case "another_key":
                connection.use_api_key("sk-after")
            case "disconnect":
                connection.disconnect()

    async def scenario() -> None:
        with pytest.MonkeyPatch.context() as patch:
            patch.setattr(server, "_emit", switch_after_answering)
            with pytest.raises(UserError, match="接続を解除したか、替えた"):
                await connection.model()

    asyncio.run(asyncio.wait_for(scenario(), 10))
