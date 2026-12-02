"""デスクトップアプリのメインプロセス（Electron）と、標準入出力でやり取りする

ポートを開かないので、この PC のほかのプロセスやブラウザのページからバックエンドに触れられない。
1 行に 1 つの JSON を読み書きする。

  メインプロセス → バックエンド: {"id": "1", "method": "status" | "login" | "logout" | "http" | "cancel", "params": {...}}
  バックエンド → メインプロセス: {"id": "1", "event": "...", ...}  （1 つの要求に複数の event を返し、最後は done か error）

http は learning-app の要求（チャット・スレッド・メッセージ）をローカルの API で処理し、応答を http_start と
http_body（base64）で少しずつ返す（SSE をそのまま流すため）。

バックエンドからクラウドの Quri を読むときは、メインプロセスに頼む（クラウドのトークンはメインプロセスだけが持つ）。
  バックエンド → メインプロセス: {"event": "cloud_get", "request_id": "c1", "path": "/v1/courses/..."}
  メインプロセス → バックエンド: {"method": "cloud_result", "params": {"request_id": "c1", "status": 200, "body": {...}}}

生成したスライドは、メインプロセスが learning-app と同じ部品で描いて測る（はみ出し・図の問題）。
  バックエンド → メインプロセス: {"event": "slide_check", "request_id": "s1", "markdown": "..."}
  メインプロセス → バックエンド: {"method": "slide_check_result", "params": {"request_id": "s1", "ok": true, "report": {...}}}

ログは標準エラーに出す（標準出力は応答だけにする）。
"""

import asyncio
import base64
import itertools
import json
import logging
import sys
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any

from fastapi import FastAPI
from pydantic_ai.exceptions import UserError

from quri_desktop_backend.credentials import default_data_dir
from quri_desktop_backend.engine import create_login_flow, credential_store, model_name
from quri_desktop_backend.local_api import create_local_api

logger = logging.getLogger(__name__)

Emit = Callable[[dict[str, Any]], None]


def _emit(message: dict[str, Any]) -> None:
    sys.stdout.write(json.dumps(message, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def web_data_dir() -> Path:
    """learning-app の会話（スレッド）を保存する場所"""
    return default_data_dir() / "local-api"


def _plan_usage_granted() -> bool:
    store = credential_store()
    return store.exists() and store.read().plan_usage_granted


class CloudBridge:
    """メインプロセスに、クラウドの Quri への GET を頼む"""

    def __init__(self, timeout: float = 30) -> None:
        self._pending: dict[str, asyncio.Future[dict[str, Any]]] = {}
        self._ids = itertools.count(1)
        self._timeout = timeout

    async def get(self, path: str) -> dict[str, Any] | None:
        request_id = f"c{next(self._ids)}"
        future: asyncio.Future[dict[str, Any]] = asyncio.get_running_loop().create_future()
        self._pending[request_id] = future
        _emit({"event": "cloud_get", "request_id": request_id, "path": path})
        try:
            result = await asyncio.wait_for(future, timeout=self._timeout)
        finally:
            # 時間切れ・取り消しのあとに届いた応答は、resolve で読み捨てる
            self._pending.pop(request_id, None)
        if result["status"] == 404:
            return None
        if result["status"] != 200:
            raise RuntimeError(
                f"クラウドの Quri から読めませんでした（{result['status']}）: {path}"
            )
        return result["body"]

    def resolve(self, params: dict[str, Any]) -> None:
        future = self._pending.pop(str(params["request_id"]), None)
        if future is not None and not future.done():
            future.set_result(params)


class SlideCheckBridge:
    """メインプロセスに、生成したスライドを描いて測るよう頼む"""

    def __init__(self, timeout: float = 60) -> None:
        self._pending: dict[str, asyncio.Future[dict[str, Any]]] = {}
        self._ids = itertools.count(1)
        self._timeout = timeout

    async def check(self, markdown: str) -> dict[str, Any]:
        request_id = f"s{next(self._ids)}"
        future: asyncio.Future[dict[str, Any]] = asyncio.get_running_loop().create_future()
        self._pending[request_id] = future
        _emit({"event": "slide_check", "request_id": request_id, "markdown": markdown})
        try:
            result = await asyncio.wait_for(future, timeout=self._timeout)
        finally:
            self._pending.pop(request_id, None)
        if not result.get("ok"):
            raise RuntimeError("メインプロセスがスライドを描いて測れませんでした")
        return result["report"]

    def resolve(self, params: dict[str, Any]) -> None:
        future = self._pending.pop(str(params["request_id"]), None)
        if future is not None and not future.done():
            future.set_result(params)


class Backend:
    def __init__(self) -> None:
        self.cloud = CloudBridge()
        self.slide_check = SlideCheckBridge()
        self._local_api: FastAPI | None = None

    def local_api(self) -> FastAPI:
        # 初めて使うときに作る（ChatGPT にサインインする前でも、メインプロセスとのやり取りは始められるように）
        if self._local_api is None:
            self._local_api = create_local_api(
                data_dir=web_data_dir(),
                cloud_get=self.cloud.get,
                slide_check=self.slide_check.check,
            )
        return self._local_api

    async def status(self, emit: Emit, params: dict[str, Any]) -> None:
        signed_in = await asyncio.to_thread(_plan_usage_granted)
        emit({"event": "status", "signed_in": signed_in, "model": model_name()})

    async def login(self, emit: Emit, params: dict[str, Any]) -> None:
        store = credential_store()
        flow = create_login_flow(store)
        # ブラウザはメインプロセスが OS のものを開く（埋め込みの画面ではサインインさせない）
        emit({"event": "open_url", "url": flow.authorization_url()})
        credentials = await flow.exchange_code_from_callback()
        store.write(credentials)
        emit(
            {"event": "status", "signed_in": credentials.plan_usage_granted, "model": model_name()}
        )

    async def logout(self, emit: Emit, params: dict[str, Any]) -> None:
        await asyncio.to_thread(credential_store().delete)
        emit({"event": "status", "signed_in": False, "model": model_name()})

    async def http(self, emit: Emit, params: dict[str, Any]) -> None:
        """learning-app の要求を、ローカルの API（ASGI）にそのまま流す"""
        body = base64.b64decode(params.get("body") or "")
        scope = {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": params["method"],
            "scheme": "app",
            "path": params["path"],
            "raw_path": params["path"].encode(),
            "query_string": params.get("query", "").encode(),
            "headers": [
                (name.lower().encode(), value.encode()) for name, value in params["headers"]
            ],
            "client": ("127.0.0.1", 0),
            "server": ("quri", 80),
        }
        received = False

        async def receive() -> dict[str, Any]:
            nonlocal received
            if not received:
                received = True
                return {"type": "http.request", "body": body, "more_body": False}
            # 応答を返し終わるまで待つ（切断の通知は送らない）
            await asyncio.Event().wait()
            return {"type": "http.disconnect"}

        async def send(message: dict[str, Any]) -> None:
            if message["type"] == "http.response.start":
                emit(
                    {
                        "event": "http_start",
                        "status": message["status"],
                        "headers": [[k.decode(), v.decode()] for k, v in message["headers"]],
                    }
                )
            elif message["type"] == "http.response.body" and message.get("body"):
                emit({"event": "http_body", "data": base64.b64encode(message["body"]).decode()})

        await self.local_api()(scope, receive, send)

    def handlers(self) -> dict[str, Callable[[Emit, dict[str, Any]], Awaitable[None]]]:
        return {
            "status": self.status,
            "login": self.login,
            "logout": self.logout,
            "http": self.http,
        }


def _error_message(error: Exception) -> str:
    if isinstance(error, UserError):
        return str(error)
    return "バックエンドでエラーが起きました。"


async def _run(
    handler: Callable[[Emit, dict[str, Any]], Awaitable[None]],
    request_id: str,
    params: dict[str, Any],
) -> None:
    def emit(message: dict[str, Any]) -> None:
        _emit({"id": request_id, **message})

    try:
        await handler(emit, params)
        emit({"event": "done"})
    except asyncio.CancelledError:
        emit({"event": "cancelled"})
        raise
    except Exception as error:
        logger.exception("要求 %s に失敗しました", request_id)
        emit({"event": "error", "message": _error_message(error)})


async def serve() -> None:
    logging.basicConfig(stream=sys.stderr, level=logging.INFO)
    backend = Backend()
    handlers = backend.handlers()
    loop = asyncio.get_running_loop()
    reader = asyncio.StreamReader(limit=16 * 1024 * 1024)
    await loop.connect_read_pipe(lambda: asyncio.StreamReaderProtocol(reader), sys.stdin)
    tasks: dict[str, asyncio.Task[None]] = {}
    _emit({"event": "ready"})
    # メインプロセスが終了して標準入力が閉じたら、バックエンドも終わる
    while line := await reader.readline():
        request = json.loads(line)
        method = request["method"]
        params = request.get("params", {})
        if method == "cloud_result":
            backend.cloud.resolve(params)
            continue
        if method == "slide_check_result":
            backend.slide_check.resolve(params)
            continue
        request_id = str(request["id"])
        if method == "cancel":
            if task := tasks.get(str(params["target"])):
                task.cancel()
            continue
        if method not in handlers:
            _emit({"id": request_id, "event": "error", "message": f"unknown method: {method}"})
            continue
        task = asyncio.create_task(_run(handlers[method], request_id, params))
        tasks[request_id] = task
        task.add_done_callback(lambda _t, rid=request_id: tasks.pop(rid, None))
    for task in tasks.values():
        task.cancel()
