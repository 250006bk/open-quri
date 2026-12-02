"""CheckBridge（メインプロセスに、生成したスライドや HTML の教材を描いて確かめるよう頼む）のテスト"""

import asyncio
import json
from typing import Any

import pytest

from quri_desktop_backend import server


@pytest.fixture
def sent(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, Any]]:
    messages: list[dict[str, Any]] = []
    monkeypatch.setattr(server, "_emit", messages.append)
    return messages


def test_原稿をメインプロセスに送り_届いた検査の結果を返す(
    capsys: pytest.CaptureFixture[str],
) -> None:
    report = {"slides": 2, "overflowing": [2], "invalidFigures": [], "figureIssues": []}

    async def scenario() -> dict[str, Any]:
        bridge = server.CheckBridge(server.SLIDE_CHECK, timeout=1)
        task = asyncio.create_task(bridge.check("## 一枚目"))
        await asyncio.sleep(0)
        bridge.resolve({"request_id": "s1", "ok": True, "report": report})
        return await task

    assert asyncio.run(scenario()) == report
    assert (
        capsys.readouterr().out
        == '{"event": "slide_check", "request_id": "s1", "markdown": "## 一枚目"}\n'
    )


def test_HTMLをメインプロセスに送り_届いた確かめの結果を返す(
    capsys: pytest.CaptureFixture[str],
) -> None:
    report = {
        "errors": [],
        "blocked": [],
        "textLength": 3,
        "overflowsWidth": False,
        "interactive": 1,
        "reported": True,
    }

    async def scenario() -> list[dict[str, Any]]:
        bridge = server.CheckBridge(server.HTML_CHECK, timeout=1)
        first = asyncio.create_task(bridge.check("<p>一つ目</p>"))
        second = asyncio.create_task(bridge.check("<p>二つ目</p>"))
        await asyncio.sleep(0)
        bridge.resolve({"request_id": "h2", "ok": True, "report": {**report, "textLength": 4}})
        bridge.resolve({"request_id": "h1", "ok": True, "report": report})
        return [await first, await second]

    assert asyncio.run(scenario()) == [report, {**report, "textLength": 4}]
    assert [json.loads(line) for line in capsys.readouterr().out.splitlines()] == [
        {"event": "html_check", "request_id": "h1", "html": "<p>一つ目</p>"},
        {"event": "html_check", "request_id": "h2", "html": "<p>二つ目</p>"},
    ]


@pytest.mark.parametrize(
    ("kind", "request_id"), [(server.SLIDE_CHECK, "s1"), (server.HTML_CHECK, "h1")]
)
def test_メインプロセスが描けなかったときは例外にする(
    sent: list[dict[str, Any]], kind: server.CheckKind, request_id: str
) -> None:
    async def scenario() -> None:
        bridge = server.CheckBridge(kind, timeout=1)
        task = asyncio.create_task(bridge.check("原稿"))
        await asyncio.sleep(0)
        bridge.resolve({"request_id": request_id, "ok": False})
        with pytest.raises(RuntimeError):
            await task

    asyncio.run(scenario())


def test_時間切れのあとに届いた結果は読み捨てる(sent: list[dict[str, Any]]) -> None:
    async def scenario() -> None:
        bridge = server.CheckBridge(server.SLIDE_CHECK, timeout=0.01)
        with pytest.raises(TimeoutError):
            await bridge.check("## 一枚目")
        bridge.resolve({"request_id": "s1", "ok": True, "report": {}})

    asyncio.run(scenario())


def test_メインプロセスから届いた結果は_同じ種類の確かめを待つ要求に渡る(
    sent: list[dict[str, Any]],
) -> None:
    async def scenario() -> tuple[dict[str, Any], dict[str, Any]]:
        backend = server.Backend()
        resolvers = backend.result_resolvers()
        slide = asyncio.create_task(backend.slide_check.check("## 一枚目"))
        html = asyncio.create_task(backend.html_check.check("<p>一</p>"))
        await asyncio.sleep(0)
        resolvers["html_check_result"]({"request_id": "h1", "ok": True, "report": {"html": 1}})
        resolvers["slide_check_result"]({"request_id": "s1", "ok": True, "report": {"slide": 1}})
        return await slide, await html

    assert asyncio.run(scenario()) == ({"slide": 1}, {"html": 1})
