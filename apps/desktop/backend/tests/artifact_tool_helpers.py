"""教材のツールのテストで共有する、呼び出しの文脈・結果の読み方・置き換えの確かめ方"""

import asyncio
import json
from types import SimpleNamespace
from typing import Any

from hypothesis import strategies as st

from quri_desktop_backend.artifacts import ArtifactRepository


def ctx(run_id: str = "run-1") -> Any:
    return SimpleNamespace(run_id=run_id)


def run(result: Any) -> Any:
    return json.loads(asyncio.run(result))


def refusal(result: Any, reason: str) -> str:
    """断った結果の status と reason を確かめ、AI が読む文を返す"""
    body = run(result)
    assert list(body) == ["status", "reason", "message"]
    assert (body["status"], body["reason"]) == ("refused", reason)
    assert body["message"].startswith("変更していません: ")
    return body["message"]


def _unique_span(shown: str, source: str, start: int, end: int) -> str:
    """shown[start:end] を、原稿の中で 1 か所に決まるまで前後に広げる（読んだ文字列全体でも決まらなければ原稿全体）"""
    while not (shown[start:end] and source.count(shown[start:end]) == 1):
        if (start, end) == (0, len(shown)):
            return source
        if end < len(shown):
            end += 1
        else:
            start -= 1
    return shown[start:end]


def assert_edits_unique_span(
    repo: ArtifactRepository,
    edit: Any,
    artifact_id: str,
    source: str,
    base_hash: str,
    shown: str,
    data: st.DataObject,
    new_string: str,
) -> None:
    """読んだ文字列から取った 1 か所に決まる文字列で置き換えると、保存して原稿のその 1 か所だけが変わることを確かめる"""
    start, end = sorted(data.draw(st.tuples(*[st.integers(0, len(shown))] * 2)))
    old_string = _unique_span(shown, source, start, end)

    result = asyncio.run(
        edit(ctx(), artifact_id, base_hash, old_string=old_string, new_string=new_string)
    )

    assert json.loads(result)["status"] == "saved", result
    assert repo.get(artifact_id).source == source.replace(old_string, new_string, 1)
