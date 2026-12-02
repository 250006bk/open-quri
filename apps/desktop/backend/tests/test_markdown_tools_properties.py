"""テキスト教材のツールの性質のテスト（Hypothesis。断った呼び出しはファイルを 1 バイトも変えず、読んだとおりの文字列で直せる）"""

import asyncio
import itertools
import json
import re
import shutil
import tempfile
from pathlib import Path
from types import SimpleNamespace
from typing import Any

from hypothesis import given, settings
from hypothesis import strategies as st
from hypothesis.stateful import Bundle, RuleBasedStateMachine, invariant, multiple, rule

from quri_desktop_backend.artifacts import MARKDOWN, ArtifactRepository
from quri_desktop_backend.markdown.tools import markdown_tools

# 書き方（guide.md）にある、保存できる原稿の長さの上限（文字数）
LIMIT = 300_000
REFUSED = "変更していません:"

# 同じ文字列が原稿の何か所にも現れるよう、少しの部品をつなげて作る
sources = st.lists(st.sampled_from(["# ", "- ", "a", "b", "\n", "`"]), max_size=10).map("".join)
lengths = st.sampled_from([None, None, None, LIMIT + 1])


def _tree(root: Path) -> dict[str, bytes | None]:
    """root の下のフォルダとファイルの中身（フォルダは None）"""
    return {
        str(path.relative_to(root)): path.read_bytes() if path.is_file() else None
        for path in root.rglob("*")
    }


def _padded(source: str, length: int | None) -> str:
    return source if length is None else source + "x" * max(length - len(source), 0)


def _hash_in(read: str) -> str:
    return re.search(r"content_hash (\w+)", read.split("\n")[0]).group(1)


class MarkdownToolsMachine(RuleBasedStateMachine):
    artifact_ids = Bundle("artifact_ids")

    def __init__(self) -> None:
        super().__init__()
        self.root = Path(tempfile.mkdtemp())
        self.repo = ArtifactRepository(self.root / "materials", kind=MARKDOWN)
        self.tools = {t.__name__: t for t in markdown_tools(repo=self.repo)}
        self.runs = itertools.count()
        # 教材ごとのチェックポイントの原稿。最後が最新
        self.model: dict[str, list[str]] = {}

    def teardown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _ctx(self) -> Any:
        return SimpleNamespace(run_id=f"run-{next(self.runs)}")

    def _base_hash(self, data: st.DataObject, artifact_id: str) -> tuple[str, bool]:
        """直すツールに渡す base_hash と、それが今の原稿のものか"""
        if data.draw(st.booleans()):
            return _hash_in(self.tools["read_markdown_artifact"](artifact_id=artifact_id)), True
        return data.draw(st.text(max_size=12)), False

    def _call(self, name: str, *args: Any, **kwargs: Any) -> str | None:
        """ツールを呼ぶ。断ったら None を返し、教材の置き場所のファイルが 1 バイトも変わっていないことを確かめる"""
        before = _tree(self.root)
        result = self.tools[name](*args, **kwargs)
        if asyncio.iscoroutine(result):
            result = asyncio.run(result)
        if result.startswith(REFUSED):
            assert _tree(self.root) == before
            return None
        return result

    def _expect_saved(
        self, artifact_id: str, result: str | None, *, refused: bool, markdown: str
    ) -> None:
        assert (result is None) == refused
        if not refused:
            self.model[artifact_id].append(markdown)
            assert json.loads(result)["checkpoint"] == len(self.model[artifact_id])

    @rule(target=artifact_ids, source=sources, length=lengths)
    def write(self, source: str, length: int | None):
        markdown = _padded(source, length)
        result = self._call("write_markdown_artifact", self._ctx(), title="題", markdown=markdown)
        assert (result is None) == (len(markdown) > LIMIT)
        if result is None:
            return multiple()
        body = json.loads(result)
        self.model[body["artifact_id"]] = [markdown]
        return body["artifact_id"]

    @rule(artifact_id=artifact_ids, data=st.data(), source=sources, length=lengths)
    def rewrite(
        self, artifact_id: str, data: st.DataObject, source: str, length: int | None
    ) -> None:
        base_hash, fresh = self._base_hash(data, artifact_id)
        markdown = _padded(source, length)
        result = self._call(
            "rewrite_markdown_artifact", self._ctx(), artifact_id, base_hash, markdown
        )
        refused = not fresh or len(markdown) > LIMIT
        self._expect_saved(artifact_id, result, refused=refused, markdown=markdown)

    @rule(
        artifact_id=artifact_ids,
        data=st.data(),
        old_string=sources,
        new_string=sources,
        replace_all=st.booleans(),
    )
    def edit(
        self,
        artifact_id: str,
        data: st.DataObject,
        old_string: str,
        new_string: str,
        replace_all: bool,
    ) -> None:
        current = self.model[artifact_id][-1]
        base_hash, fresh = self._base_hash(data, artifact_id)
        result = self._call(
            "edit_markdown_artifact",
            self._ctx(),
            artifact_id,
            base_hash,
            old_string=old_string,
            new_string=new_string,
            replace_all=replace_all,
        )
        count = current.count(old_string) if old_string else 0
        edited = current.replace(old_string, new_string, -1 if replace_all else 1)
        refused = not fresh or count == 0 or (count > 1 and not replace_all)
        self._expect_saved(artifact_id, result, refused=refused, markdown=edited)

    @rule(artifact_id=artifact_ids, data=st.data())
    def restore(self, artifact_id: str, data: st.DataObject) -> None:
        checkpoints = self.model[artifact_id]
        number = data.draw(st.integers(0, len(checkpoints) + 1))
        exists = 1 <= number <= len(checkpoints)
        result = self._call(
            "restore_markdown_artifact_checkpoint",
            self._ctx(),
            artifact_id=artifact_id,
            checkpoint=number,
        )
        markdown = checkpoints[number - 1] if exists else ""
        self._expect_saved(artifact_id, result, refused=not exists, markdown=markdown)

    @rule(artifact_id=st.uuids().map(str))
    def edit_unknown_id(self, artifact_id: str) -> None:
        assert self._call("edit_markdown_artifact", self._ctx(), artifact_id, "", "a", "b") is None

    @invariant()
    def 保存された原稿とチェックポイントが模型と同じ(self) -> None:
        listed = json.loads(self.tools["list_markdown_artifacts"]())
        assert {m["artifact_id"] for m in listed} == set(self.model)
        for artifact_id, checkpoints in self.model.items():
            assert self.repo.get(artifact_id).source == checkpoints[-1]
            for number, markdown in enumerate(checkpoints, start=1):
                assert self.repo.get_checkpoint(artifact_id, number) == markdown


MarkdownToolsMachine.TestCase.settings = settings(
    max_examples=20, stateful_step_count=15, deadline=None
)
TestMarkdownTools = MarkdownToolsMachine.TestCase


# 行の中身には、空行・タブ・単独の \r・全角文字・絵文字を混ぜる
lines = st.text(alphabet=st.sampled_from(["a", " ", "\t", "\r", "#", "あ", "😀"]), max_size=6)


@st.composite
def sources_with_lines(draw: st.DrawFn) -> str:
    body = draw(st.lists(lines, min_size=1, max_size=12))
    newline = draw(st.sampled_from(["\n", "\r\n"]))
    return newline.join(body) + (newline if draw(st.booleans()) else "")


def _shown(read: str) -> str:
    """read_markdown_artifact の結果から行番号とその後のタブを外し、行をつなぎ直したもの"""
    return "\n".join(row.split("\t", 1)[1] for row in read.split("\n")[1:])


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


@settings(max_examples=60, deadline=None)
@given(source=sources_with_lines().filter(bool), data=st.data(), new_string=lines)
def test_読んだ原稿から取った1か所に決まる文字列で_置き換えられる(
    source: str, data: st.DataObject, new_string: str
) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        repo = ArtifactRepository(Path(tmp), kind=MARKDOWN)
        tools = {t.__name__: t for t in markdown_tools(repo=repo)}
        artifact_id = repo.create(title="題", source=source)
        read = tools["read_markdown_artifact"](artifact_id=artifact_id)
        shown = _shown(read)
        start, end = sorted(data.draw(st.tuples(*[st.integers(0, len(shown))] * 2)))
        old_string = _unique_span(shown, source, start, end)

        result = asyncio.run(
            tools["edit_markdown_artifact"](
                SimpleNamespace(run_id="run-1"),
                artifact_id,
                _hash_in(read),
                old_string=old_string,
                new_string=new_string,
            )
        )

        assert not result.startswith(REFUSED), result
        assert repo.get(artifact_id).source == source.replace(old_string, new_string, 1)
