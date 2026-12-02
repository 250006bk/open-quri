"""SlideCheckBridge（メインプロセスに、生成したスライドを描いて測るよう頼む）のテスト"""

import asyncio
from typing import Any

import pytest

from quri_desktop_backend import server


@pytest.fixture
def sent(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = []
    monkeypatch.setattr(server, "_emit", messages.append)
    return messages


def test_原稿をメインプロセスに送り_届いた検査の結果を返す(sent: list[dict[str, Any]]) -> None:
    report = {"slides": 2, "overflowing": [2], "invalidFigures": [], "figureIssues": []}

    async def scenario() -> dict[str, Any]:
        bridge = server.SlideCheckBridge(timeout=1)
        task = asyncio.create_task(bridge.check("## 一枚目"))
        await asyncio.sleep(0)
        bridge.resolve({"request_id": "s1", "ok": True, "report": report})
        return await task

    assert asyncio.run(scenario()) == report
    assert sent == [{"event": "slide_check", "request_id": "s1", "markdown": "## 一枚目"}]


def test_メインプロセスが描けなかったときは例外にする(sent: list[dict[str, Any]]) -> None:
    async def scenario() -> None:
        bridge = server.SlideCheckBridge(timeout=1)
        task = asyncio.create_task(bridge.check("## 一枚目"))
        await asyncio.sleep(0)
        bridge.resolve({"request_id": "s1", "ok": False})
        with pytest.raises(RuntimeError):
            await task

    asyncio.run(scenario())


def test_時間切れのあとに届いた結果は読み捨てる(sent: list[dict[str, Any]]) -> None:
    async def scenario() -> None:
        bridge = server.SlideCheckBridge(timeout=0.01)
        with pytest.raises(TimeoutError):
            await bridge.check("## 一枚目")
        bridge.resolve({"request_id": "s1", "ok": True, "report": {}})

    asyncio.run(scenario())
