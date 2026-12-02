"""CheckBridge の性質のテスト（Hypothesis）

メインプロセスからの結果がどんな順で届いても（知らない ID、同じ ID の 2 回目、時間切れや取り消しの
あと、ほかの種類の ID）、待っている確かめはそれぞれ自分の ID の最初の結果だけを受け取り、何も投げない。
"""

import asyncio
import itertools
from typing import Any

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from quri_desktop_backend import server

KINDS = {"s": server.SLIDE_CHECK, "h": server.HTML_CHECK}

request_ids = st.one_of(
    st.sampled_from(["s1", "s2", "s3", "h1", "h2", "h3"]),
    st.integers(0, 3),
    st.text(max_size=3),
)
events = st.lists(
    st.one_of(
        st.tuples(st.just("start"), st.sampled_from("sh")),
        st.tuples(st.just("resolve"), st.sampled_from("sh"), request_ids, st.booleans()),
        # 始めた確かめの ID を、その確かめの種類で届ける（2 回目や、取り消しのあとにも届く）
        st.tuples(st.just("resolve_started"), st.integers(0, 3), st.booleans()),
        st.tuples(st.just("cancel"), st.integers(0, 3)),
        # 結果を続けて届けるあいだは待たない（メインプロセスからの行は、待たずに続けて読むことがある）
        st.tuples(st.just("settle")),
    ),
    max_size=24,
)
# 0 秒なら、待ち始めてすぐ時間切れになる
timeouts = st.fixed_dictionaries({"s": st.sampled_from([60, 0]), "h": st.sampled_from([60, 0])})


async def _settle() -> None:
    for _ in range(5):
        await asyncio.sleep(0)


def _outcome(result: Any) -> tuple[str, Any]:
    if isinstance(result, asyncio.CancelledError):
        return ("cancelled", None)
    if isinstance(result, TimeoutError):
        return ("timeout", None)
    if isinstance(result, RuntimeError):
        return ("failed", None)
    if isinstance(result, BaseException):
        return ("raised", repr(result))
    return ("report", result)


async def _play(timeouts: dict[str, float], events: list[tuple]) -> None:
    bridges = {p: server.CheckBridge(KINDS[p], timeout=timeouts[p]) for p in KINDS}
    # 始めた確かめ（種類、自分の ID、タスク）と、模型の上でまだ結果を待っているもの
    started: list[tuple[str, str, asyncio.Task[dict[str, Any]]]] = []
    waiting: set[int] = set()
    expected: dict[int, tuple[str, Any]] = {}
    reports = itertools.count()

    def deliver(prefix: str, request_id: object, ok: bool) -> None:
        params = {"request_id": request_id, "ok": ok, "report": {"n": next(reports)}}
        for index in sorted(waiting):
            own_prefix, own_id, _ = started[index]
            if (own_prefix, own_id) == (prefix, str(request_id)):
                waiting.discard(index)
                expected[index] = ("report", params["report"]) if ok else ("failed", None)
        bridges[prefix].resolve(params)

    for event in events:
        match event:
            case ("start", prefix):
                number = sum(1 for p, _, _ in started if p == prefix) + 1
                task = asyncio.create_task(bridges[prefix].check("原稿"))
                started.append((prefix, f"{prefix}{number}", task))
                waiting.add(len(started) - 1)
                await _settle()
            case ("resolve", prefix, request_id, ok):
                deliver(prefix, request_id, ok)
            case ("resolve_started", index, ok) if index < len(started):
                prefix, request_id, _ = started[index]
                deliver(prefix, request_id, ok)
            case ("cancel", index) if index < len(started):
                # 先に届いた結果を受け取らせてから取り消す（受け取ったあとの取り消しは何もしない）
                await _settle()
                if index in waiting:
                    waiting.discard(index)
                    expected[index] = ("cancelled", None)
                started[index][2].cancel()
            case ("settle",):
                await _settle()
    await _settle()
    for index in waiting:
        expected[index] = ("cancelled", None)
        started[index][2].cancel()
    results = await asyncio.gather(*(task for _, _, task in started), return_exceptions=True)

    for index, ((prefix, _, _), result) in enumerate(zip(started, results, strict=True)):
        outcome = _outcome(result)
        if timeouts[prefix] == 0:
            # 時間切れがいつ起きるかはイベントループの回り方による。時間切れでなければ模型どおり
            assert outcome in [expected[index], ("timeout", None)]
        else:
            assert outcome == expected[index]


def test_待っている確かめは_自分のIDの最初の結果だけを受け取り_何も投げない(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(server, "_emit", lambda _message: None)

    @settings(max_examples=1000, deadline=None)
    @given(timeouts=timeouts, events=events)
    def check(timeouts: dict[str, float], events: list[tuple]) -> None:
        asyncio.run(_play(timeouts, events))

    check()
