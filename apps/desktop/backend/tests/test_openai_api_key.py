"""入力された OpenAI の API キーを、保存する前に確かめるテスト（OpenAI には接続しない）"""

import asyncio
import json
from collections.abc import Callable

import httpx2
import pytest
from openai import AsyncOpenAI
from pydantic_ai.exceptions import UserError

from quri_desktop_backend.openai_api_key import check_api_key

_KEY = "sk-test-1234"


def _check(respond: Callable[[httpx2.Request], httpx2.Response], api_key: str = _KEY) -> None:
    async def run() -> None:
        async with httpx2.AsyncClient(transport=httpx2.MockTransport(respond)) as http_client:
            client = AsyncOpenAI(api_key=api_key, http_client=http_client)
            await check_api_key(client, model="gpt-test")

    asyncio.run(run())


def _error(status: int, code: str) -> Callable[[httpx2.Request], httpx2.Response]:
    body = {"error": {"message": f"Incorrect API key provided: {_KEY}", "code": code}}
    return lambda _request: httpx2.Response(status, json=body)


def test_asks_answering_model_with_entered_key() -> None:
    """回答に使うモデルに、入力されたキーで短い要求を送って確かめる"""
    sent: list[httpx2.Request] = []

    def respond(request: httpx2.Request) -> httpx2.Response:
        sent.append(request)
        return httpx2.Response(200, json={"id": "resp_1", "object": "response", "output": []})

    _check(respond)

    (request,) = sent
    assert str(request.url) == "https://api.openai.com/v1/responses"
    assert request.headers["authorization"] == f"Bearer {_KEY}"
    body = json.loads(request.content)
    assert body["model"] == "gpt-test"
    # OpenAI の側に、確かめるための要求を残さない
    assert body["store"] is False


@pytest.mark.parametrize(
    ("status", "code", "message"),
    [
        (401, "invalid_api_key", "正しくないか、無効"),
        (429, "insufficient_quota", "残高"),
        (403, "insufficient_permissions", "gpt-test を使う権限"),
        (404, "model_not_found", "gpt-test を使う権限"),
        (429, "rate_limit_exceeded", "時間をおいて"),
        (500, "server_error", "時間をおいて"),
    ],
)
def test_explains_why_key_cannot_be_used(status: int, code: str, message: str) -> None:
    """使えない理由ごとに、次にすることがわかる文にし、キーは文に入れない"""
    respond = _error(status, code)
    with pytest.raises(UserError, match=message) as raised:
        _check(respond)

    assert _KEY not in str(raised.value)
    # ログに出る元の失敗には、OpenAI の応答に入ったキーの一部が含まれる
    assert raised.value.__suppress_context__


def test_explains_connection_failure() -> None:
    """OpenAI に届かないときは、キーのせいにせず、繰り返して待たせずに伝える"""
    attempts: list[httpx2.Request] = []

    def fail(request: httpx2.Request) -> httpx2.Response:
        attempts.append(request)
        raise httpx2.ConnectError("offline", request=request)

    with pytest.raises(UserError, match="OpenAI に接続できませんでした"):
        _check(fail)

    assert len(attempts) == 1
