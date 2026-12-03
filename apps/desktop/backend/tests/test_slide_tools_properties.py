"""スライドのツールの操作の並びを、スライドの本文の一覧という模型と比べる状態機械のテスト（Hypothesis）"""

import asyncio
import itertools
import json
import re
import shutil
import tempfile
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from hypothesis import settings
from hypothesis import strategies as st
from hypothesis.stateful import RuleBasedStateMachine, initialize, invariant, precondition, rule

from quri_desktop_backend.artifacts import SLIDES, ArtifactRepository
from quri_desktop_backend.slides.deck_text import split_slides
from quri_desktop_backend.slides.tools import slide_tools

FRONT = "---\nmarp: true\ntheme: meridian\n---\n"


async def _no_problems(_markdown: str) -> dict[str, Any]:
    return {"overflowing": [], "invalidFigures": [], "figureIssues": []}


class SlideToolsMachine(RuleBasedStateMachine):
    def __init__(self) -> None:
        super().__init__()
        self.root = Path(tempfile.mkdtemp())
        self.repo = ArtifactRepository(self.root / "artifacts", kind=SLIDES)
        self.tools = {t.__name__: t for t in slide_tools(repo=self.repo, check=_no_problems)}
        self.ids = itertools.count()
        self.runs = itertools.count()
        # チェックポイントごとのスライドの本文の一覧（最後が今の原稿）
        self.history: list[list[str]] = []

    def teardown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _body(self) -> str:
        # 「スライド1」が「スライド10」の一部にならないよう、番号を括弧で閉じる
        return f"## スライド（{next(self.ids)}）"

    def _ctx(self) -> Any:
        return SimpleNamespace(run_id=f"run-{next(self.runs)}")

    def _call(self, name: str, *args: Any, **kwargs: Any) -> str:
        return asyncio.run(self.tools[name](self._ctx(), *args, **kwargs))

    def _content_hash(self) -> str:
        header = self.tools["read_slide_artifact"](artifact_id=self.artifact_id).split("\n")[0]
        return re.search(r"content_hash (\w+)", header).group(1)

    @property
    def current(self) -> list[str]:
        return self.history[-1]

    @initialize(count=st.integers(1, 4))
    def write(self, count: int) -> None:
        bodies = [self._body() for _ in range(count)]
        markdown = FRONT + "---\n".join(f"\n{body}\n\n" for body in bodies)
        result = json.loads(self._call("write_slide_artifact", markdown=markdown, title="題"))
        self.artifact_id = result["artifact_id"]
        self.history.append(bodies)

    @rule(data=st.data())
    def edit(self, data: st.DataObject) -> None:
        index = data.draw(st.integers(0, len(self.current) - 1))
        new_body = self._body()
        self._call(
            "edit_slide_artifact",
            self.artifact_id,
            self._content_hash(),
            old_string=self.current[index],
            new_string=new_body,
        )
        self.history.append(
            [new_body if i == index else body for i, body in enumerate(self.current)]
        )

    @rule(data=st.data(), count=st.integers(1, 2))
    def insert(self, data: st.DataObject, count: int) -> None:
        after = data.draw(st.integers(0, len(self.current)))
        bodies = [self._body() for _ in range(count)]
        self._call(
            "insert_slides",
            self.artifact_id,
            self._content_hash(),
            after=after,
            markdown="\n---\n".join(bodies),
        )
        self.history.append(self.current[:after] + bodies + self.current[after:])

    @precondition(lambda self: len(self.current) >= 2)
    @rule(data=st.data())
    def delete(self, data: st.DataObject) -> None:
        start = data.draw(st.integers(1, len(self.current)))
        end = data.draw(st.integers(start, len(self.current)))
        result = self._call(
            "delete_slides", self.artifact_id, self._content_hash(), start=start, end=end
        )
        if end - start + 1 == len(self.current):
            assert json.loads(result)["reason"] == "would_delete_all"
            return
        self.history.append(self.current[: start - 1] + self.current[end:])

    @rule(data=st.data())
    def restore(self, data: st.DataObject) -> None:
        checkpoint = data.draw(st.integers(1, len(self.history)))
        self._call(
            "restore_slide_artifact_checkpoint", artifact_id=self.artifact_id, checkpoint=checkpoint
        )
        self.history.append(self.history[checkpoint - 1])

    @precondition(lambda self: any(bodies != self.current for bodies in self.history))
    @rule(data=st.data())
    def edit_after_the_markdown_changed(self, data: st.DataObject) -> None:
        # 読んだあとに、学ぶ人が中身の違う前のチェックポイントに戻した
        stale = self._content_hash()
        different = [v for v, bodies in enumerate(self.history, 1) if bodies != self.current]
        checkpoint = data.draw(st.sampled_from(different))
        self._call(
            "restore_slide_artifact_checkpoint", artifact_id=self.artifact_id, checkpoint=checkpoint
        )
        self.history.append(self.history[checkpoint - 1])

        result = self._call(
            "edit_slide_artifact",
            self.artifact_id,
            stale,
            old_string=self.current[0],
            new_string="## 変",
        )

        assert json.loads(result)["reason"] == "stale"

    @invariant()
    def 原稿のスライドとチェックポイントの数が模型と同じ(self) -> None:
        artifact = self.repo.get(self.artifact_id)
        assert artifact is not None
        _, slides = split_slides(artifact.source)
        assert [slide.strip("\n") for slide in slides] == self.current
        assert artifact.current_checkpoint == len(self.history)


SlideToolsMachine.TestCase.settings = settings(
    max_examples=40, stateful_step_count=15, deadline=None
)
TestSlideTools = SlideToolsMachine.TestCase
