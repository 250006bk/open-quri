"""CloudBridge（メインプロセスにクラウドの Quri への GET を頼む）のテスト"""

import asyncio

import pytest

from quri_desktop_backend import server


@pytest.fixture(autouse=True)
def _no_stdout(monkeypatch: pytest.MonkeyPatch) -> None:
    # メインプロセスへの依頼（標準出力）は書かない
    monkeypatch.setattr(server, "_emit", lambda _message: None)


def test_時間切れのあとに届いた応答を受け取っても例外にならない() -> None:
    async def scenario() -> None:
        bridge = server.CloudBridge(timeout=0.01)
        with pytest.raises(TimeoutError):
            await bridge.get("/v1/courses/llm2025")
        bridge.resolve({"request_id": "c1", "status": 200, "body": {"title": "遅れた応答"}})

    asyncio.run(scenario())


def test_時間内に届いた応答の本文を返す() -> None:
    async def scenario() -> dict[str, object] | None:
        bridge = server.CloudBridge(timeout=1)
        task = asyncio.create_task(bridge.get("/v1/courses/llm2025"))
        await asyncio.sleep(0)
        bridge.resolve({"request_id": "c1", "status": 200, "body": {"title": "講座"}})
        return await task

    assert asyncio.run(scenario()) == {"title": "講座"}
