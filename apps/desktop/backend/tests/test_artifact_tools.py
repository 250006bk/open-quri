"""教材を書くツールの結果の約束（保存したか断ったかを status で示す JSON）を、核（ArtifactEditor）で確かめる。直す流れのふるまいは種類ごとのツールのテストが見る"""

import tempfile
from pathlib import Path
from typing import Any, get_args

from hypothesis import given, settings
from hypothesis import strategies as st

from quri_desktop_backend.artifact_tools import ArtifactEditor, RefusalReason, Refused
from quri_desktop_backend.artifacts import SLIDES, ArtifactRepository
from tests.artifact_tool_helpers import ctx, run


async def _inspect_refusing_long(source: str) -> dict[str, Any]:
    if len(source) > 3:
        raise Refused("too_large", "変更していません: 長すぎます。")
    return {"chars": len(source)}


fragments = st.text(alphabet="ab", max_size=4)


@settings(max_examples=100, deadline=None)
@given(
    calls=st.lists(
        st.one_of(
            st.tuples(st.just("create"), fragments),
            st.tuples(st.just("change"), st.booleans(), fragments),
            st.tuples(st.just("replace"), st.booleans(), fragments, fragments, st.booleans()),
            st.tuples(st.just("restore"), st.integers(0, 4)),
            st.tuples(st.just("unknown_id"), fragments),
        ),
        max_size=12,
    )
)
def test_書くツールの結果は_いつもstatusで保存したか断ったかが分かるJSON(
    calls: list[tuple],
) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        editor = ArtifactEditor(
            repo=ArtifactRepository(Path(tmp), kind=SLIDES),
            kind="text",
            inspect=_inspect_refusing_long,
            noun="その教材",
            list_tool="list_text_artifacts",
            read_tool="read_text_artifact",
        )
        artifact_id = "missing"
        latest_hash = ""
        for call in calls:
            match call:
                case ("create", source):
                    body = run(editor.create(ctx(), "題", source))
                case ("change", fresh, source):
                    base_hash = latest_hash if fresh else "stale"
                    body = run(editor.change(ctx(), artifact_id, base_hash, lambda _: source))
                case ("replace", fresh, old, new, replace_all):
                    base_hash = latest_hash if fresh else "stale"
                    body = run(editor.replace(ctx(), artifact_id, base_hash, old, new, replace_all))
                case ("restore", checkpoint):
                    body = run(editor.restore(ctx(), artifact_id, checkpoint))
                case (_, source):
                    body = run(editor.change(ctx(), "no-such-id", None, lambda _: source))
            assert body["status"] in {"saved", "refused"}
            if body["status"] == "saved":
                assert list(body)[:2] == ["status", "artifact_id"]
                artifact_id, latest_hash = body["artifact_id"], body["content_hash"]
            else:
                assert list(body) == ["status", "reason", "message"]
                assert body["reason"] in get_args(RefusalReason)
                assert body["message"].startswith("変更していません:")
