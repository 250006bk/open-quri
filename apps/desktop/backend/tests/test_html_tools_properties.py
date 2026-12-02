"""HTML の教材のツールの性質のテスト（Hypothesis）

ツールの呼び出しの並びを、チェックポイントごとの原稿の一覧という模型と比べ、断った呼び出しは
教材の置き場所のファイルを 1 バイトも変えないことを確かめる。あわせて、読むツールで読んだとおりの
文字列で、置き換えるツールが直せることを確かめる。
"""

import asyncio
import itertools
import json
import re
import shutil
import tempfile
import uuid
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest
from hypothesis import example, given, settings
from hypothesis import strategies as st
from hypothesis.stateful import Bundle, RuleBasedStateMachine, invariant, multiple, rule

from quri_desktop_backend.artifacts import HTML, ArtifactRepository
from quri_desktop_backend.html.tools import html_tools

# 作り方（guide.md）にある、保存できる HTML の長さの上限（文字数）
LIMIT = 300_000
REFUSED = "変更していません:"
OK: dict[str, Any] = {
    "errors": [],
    "blocked": [],
    "textLength": 1,
    "overflowsWidth": False,
    "interactive": 1,
    "reported": True,
}

# 同じ文字列が原稿の何か所にも現れるよう、少しの部品をつなげて作る
sources = st.lists(st.sampled_from(["<p>", "</p>", "a", "b", "\n", "\t"]), max_size=10).map("".join)
# 上限を超える長さだけを試す（上限ちょうどの保存は test_html_tools.py で確かめる。ここで保存すると毎回 30 万文字を読み直して遅い）
lengths = st.sampled_from([None, None, None, LIMIT + 1])
failures = st.sampled_from([None, None, RuntimeError("描けなかった"), TimeoutError()])


async def _no_problems(_html: str) -> dict[str, Any]:
    return OK


class SwitchableCheck:
    """描いて確かめる側。failure を入れると、メインプロセスが確かめられなかった・時間切れのときのように投げる"""

    def __init__(self) -> None:
        self.failure: Exception | None = None

    async def __call__(self, _html: str) -> dict[str, Any]:
        if self.failure is not None:
            raise self.failure
        return OK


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


def _part_of(text: str) -> st.SearchStrategy[str]:
    return st.tuples(st.integers(0, len(text)), st.integers(0, len(text))).map(
        lambda ends: text[min(ends) : max(ends)]
    )


class HtmlToolsMachine(RuleBasedStateMachine):
    artifact_ids = Bundle("artifact_ids")

    def __init__(self) -> None:
        super().__init__()
        self.root = Path(tempfile.mkdtemp())
        self.repo = ArtifactRepository(self.root / "materials", kind=HTML)
        self.check = SwitchableCheck()
        self.tools = {t.__name__: t for t in html_tools(repo=self.repo, check=self.check)}
        self.runs = itertools.count()
        # 教材ごとのチェックポイント（原稿と、保存した返事の run_id）。最後が最新
        self.model: dict[str, list[tuple[str, str]]] = {}
        # 原稿ごとの、ツールが返した・読んだ content_hash（古い base_hash を作るのにも使う）
        self.hashes: dict[str, str] = {}

    def teardown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _ctx(self, artifact_id: str | None = None, *, same_run: bool = False) -> Any:
        # 同じ返事の中での保存は、最新のチェックポイントを書き換える
        if same_run and artifact_id is not None:
            return SimpleNamespace(run_id=self.model[artifact_id][-1][1])
        return SimpleNamespace(run_id=f"run-{next(self.runs)}")

    def _remember_hash(self, html: str, content_hash: str) -> None:
        assert self.hashes.setdefault(html, content_hash) == content_hash

    def _base_hash(self, data: st.DataObject, artifact_id: str) -> tuple[str, bool]:
        """直すツールに渡す base_hash と、それが今の原稿のものか"""
        current = self.model[artifact_id][-1][0]
        older = sorted({html for html, _ in self.model[artifact_id]} - {current} & set(self.hashes))
        choice = data.draw(
            st.sampled_from(["current", "current", "garbage", *(["older"] if older else [])])
        )
        if choice == "current":
            content_hash = _hash_in(self.tools["read_html_artifact"](artifact_id=artifact_id))
            self._remember_hash(current, content_hash)
            return content_hash, True
        if choice == "older":
            return self.hashes[data.draw(st.sampled_from(older))], False
        return data.draw(st.text(max_size=12)), False

    def _call(self, name: str, failure: Exception | None, *args: Any, **kwargs: Any) -> str | None:
        """ツールを呼ぶ。断ったら None を返し、教材の置き場所のファイルが 1 バイトも変わっていないことを確かめる"""
        before = _tree(self.root)
        self.check.failure = failure
        try:
            result = self.tools[name](*args, **kwargs)
            if asyncio.iscoroutine(result):
                result = asyncio.run(result)
        finally:
            self.check.failure = None
        if result.startswith(REFUSED):
            assert _tree(self.root) == before
            return None
        return result

    def _expect_saved(
        self, artifact_id: str, result: str | None, *, refused: bool, html: str, run_id: str
    ) -> None:
        assert (result is None) == refused
        if refused:
            return
        checkpoints = self.model[artifact_id]
        if checkpoints[-1][1] == run_id:
            checkpoints[-1] = (html, run_id)
        else:
            checkpoints.append((html, run_id))
        body = json.loads(result)
        assert body["checkpoint"] == len(checkpoints)
        self._remember_hash(html, body["content_hash"])

    @rule(target=artifact_ids, source=sources, length=lengths, failure=failures)
    def write(self, source: str, length: int | None, failure: Exception | None):
        html = _padded(source, length)
        ctx = self._ctx()
        result = self._call("write_html_artifact", failure, ctx, title="題", html=html)
        assert (result is None) == (failure is not None or len(html) > LIMIT)
        if result is None:
            return multiple()
        body = json.loads(result)
        assert body["checkpoint"] == 1
        self.model[body["artifact_id"]] = [(html, ctx.run_id)]
        self._remember_hash(html, body["content_hash"])
        return body["artifact_id"]

    @rule(
        artifact_id=artifact_ids,
        data=st.data(),
        source=sources,
        length=lengths,
        failure=failures,
        same_run=st.booleans(),
    )
    def rewrite(
        self,
        artifact_id: str,
        data: st.DataObject,
        source: str,
        length: int | None,
        failure: Exception | None,
        same_run: bool,
    ) -> None:
        base_hash, fresh = self._base_hash(data, artifact_id)
        html = _padded(source, length)
        ctx = self._ctx(artifact_id, same_run=same_run)
        result = self._call("rewrite_html_artifact", failure, ctx, artifact_id, base_hash, html)
        refused = not fresh or failure is not None or len(html) > LIMIT
        self._expect_saved(artifact_id, result, refused=refused, html=html, run_id=ctx.run_id)

    @rule(
        artifact_id=artifact_ids,
        data=st.data(),
        new_string=sources,
        replace_all=st.sampled_from([False, False, True]),
        grow=st.sampled_from([False, False, False, True]),
        failure=failures,
        same_run=st.booleans(),
    )
    def edit(
        self,
        artifact_id: str,
        data: st.DataObject,
        new_string: str,
        replace_all: bool,
        grow: bool,
        failure: Exception | None,
        same_run: bool,
    ) -> None:
        current = self.model[artifact_id][-1][0]
        base_hash, fresh = self._base_hash(data, artifact_id)
        # 原稿の中の文字列（1 か所・何か所にもある・空）と、原稿にない文字列を混ぜる
        repeated = sorted({c for c in current if current.count(c) > 1}) or ["a"]
        old_string = data.draw(st.one_of(_part_of(current), st.sampled_from(repeated), sources))
        new_string = _padded(new_string, LIMIT + 1) if grow else new_string
        ctx = self._ctx(artifact_id, same_run=same_run)
        result = self._call(
            "edit_html_artifact",
            failure,
            ctx,
            artifact_id,
            base_hash,
            old_string=old_string,
            new_string=new_string,
            replace_all=replace_all,
        )
        count = current.count(old_string) if old_string else 0
        edited = current.replace(old_string, new_string, -1 if replace_all else 1)
        refused = (
            not fresh
            or count == 0
            or (count > 1 and not replace_all)
            or len(edited) > LIMIT
            or failure is not None
        )
        self._expect_saved(artifact_id, result, refused=refused, html=edited, run_id=ctx.run_id)

    @rule(artifact_id=artifact_ids, data=st.data())
    def edit_where_old_string_is_not_unique(self, artifact_id: str, data: st.DataObject) -> None:
        # 4 つの条件が重なったときだけ起きる断り方なので、edit の規則に任せると稀にしか試されない
        current = self.model[artifact_id][-1][0]
        repeated = sorted({c for c in current if current.count(c) > 1})
        if not repeated:
            return
        content_hash = _hash_in(self.tools["read_html_artifact"](artifact_id=artifact_id))
        result = self._call(
            "edit_html_artifact",
            None,
            self._ctx(),
            artifact_id,
            content_hash,
            old_string=data.draw(st.sampled_from(repeated)),
            new_string="c",
        )
        assert result is None

    @rule(artifact_id=artifact_ids, replace_all=st.booleans())
    def edit_with_empty_old_string(self, artifact_id: str, replace_all: bool) -> None:
        # 空の文字列は原稿のどこにでも「ある」ので、断らないと replace_all で全部の文字の間に差し込まれる。edit の規則では稀にしか重ならない
        content_hash = _hash_in(self.tools["read_html_artifact"](artifact_id=artifact_id))
        result = self._call(
            "edit_html_artifact",
            None,
            self._ctx(),
            artifact_id,
            content_hash,
            old_string="",
            new_string="c",
            replace_all=replace_all,
        )
        assert result is None

    @rule(artifact_id=artifact_ids, data=st.data(), failure=failures, same_run=st.booleans())
    def restore(
        self, artifact_id: str, data: st.DataObject, failure: Exception | None, same_run: bool
    ) -> None:
        checkpoints = self.model[artifact_id]
        number = data.draw(st.integers(-1, len(checkpoints) + 2))
        exists = 1 <= number <= len(checkpoints)
        html = checkpoints[number - 1][0] if exists else ""
        ctx = self._ctx(artifact_id, same_run=same_run)
        result = self._call(
            "restore_html_artifact_checkpoint",
            failure,
            ctx,
            artifact_id=artifact_id,
            checkpoint=number,
        )
        refused = not exists or failure is not None
        self._expect_saved(artifact_id, result, refused=refused, html=html, run_id=ctx.run_id)

    @rule(data=st.data(), failure=failures)
    def call_with_unknown_id(self, data: st.DataObject, failure: Exception | None) -> None:
        artifact_id = data.draw(
            st.one_of(st.uuids().map(str), st.text(max_size=40)).filter(
                lambda v: v not in self.model
            )
        )
        ctx = self._ctx()
        calls = {
            "read_html_artifact": lambda: self._call("read_html_artifact", failure, artifact_id),
            "rewrite_html_artifact": lambda: self._call(
                "rewrite_html_artifact", failure, ctx, artifact_id, "", "<p></p>"
            ),
            "edit_html_artifact": lambda: self._call(
                "edit_html_artifact", failure, ctx, artifact_id, "", "a", "b"
            ),
            "restore_html_artifact_checkpoint": lambda: self._call(
                "restore_html_artifact_checkpoint", failure, ctx, artifact_id, 1
            ),
        }
        assert calls[data.draw(st.sampled_from(sorted(calls)))]() is None

    @invariant()
    def 保存された原稿とチェックポイントが模型と同じ(self) -> None:
        listed = json.loads(self.tools["list_html_artifacts"]())
        assert {m["artifact_id"] for m in listed} == set(self.model)
        for artifact_id, checkpoints in self.model.items():
            artifact = self.repo.get(artifact_id)
            assert artifact is not None
            assert artifact.source == checkpoints[-1][0]
            assert [v.checkpoint for v in artifact.checkpoints] == list(
                range(1, len(checkpoints) + 1)
            )
            for number, (html, _) in enumerate(checkpoints, start=1):
                assert self.repo.get_checkpoint(artifact_id, number) == html
            copy = self.root / "materials" / artifact_id / HTML.source_file
            assert copy.read_text(encoding="utf-8", newline="") == checkpoints[-1][0]


HtmlToolsMachine.TestCase.settings = settings(
    max_examples=40, stateful_step_count=20, deadline=None
)
TestHtmlTools = HtmlToolsMachine.TestCase


# 行の中身には、空行・タブ・単独の \r・全角文字・絵文字を混ぜる
lines = st.text(alphabet=st.sampled_from(["a", " ", "\t", "\r", "<", "あ", "😀"]), max_size=6)


@st.composite
def sources_with_lines(draw: st.DrawFn) -> str:
    # 行番号の桁が変わる 9→10 行・99→100 行の前後を混ぜる
    count = draw(st.one_of(st.integers(0, 12), st.sampled_from([9, 10, 11, 99, 100, 101])))
    body = draw(st.lists(lines, min_size=count, max_size=count))
    newline = draw(st.sampled_from(["\n", "\r\n"]))
    return newline.join(body) + (newline if draw(st.booleans()) else "")


def _rows(read: str) -> tuple[int, list[tuple[int, str]]]:
    """read_html_artifact の結果の、全体の行数と、行番号を外した (行番号, 行) の並び"""
    header, *rows = read.split("\n")
    total = int(re.search(r"全 (\d+) 行", header).group(1))
    return total, [(int(number), text) for number, text in (row.split("\t", 1) for row in rows)]


def _tools_with(tmp: str, source: str) -> tuple[ArtifactRepository, dict, str]:
    repo = ArtifactRepository(Path(tmp), kind=HTML)
    tools = {t.__name__: t for t in html_tools(repo=repo, check=_no_problems)}
    return repo, tools, repo.create(title="題", source=source)


@settings(max_examples=120, deadline=None)
@given(
    source=sources_with_lines(),
    start_line=st.integers(1, 105),
    end_line=st.one_of(st.none(), st.integers(0, 105)),
)
# 行番号が 5 桁の欄からあふれる 100000 行目の前後
@example(source="\n" * 100_000 + "a", start_line=99_999, end_line=None)
def test_読んだ行から行番号を外すと_原稿のその行がそのまま戻る(
    source: str, start_line: int, end_line: int | None
) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        _, tools, artifact_id = _tools_with(tmp, source)

        total, every = _rows(tools["read_html_artifact"](artifact_id=artifact_id))
        part_total, part = _rows(
            tools["read_html_artifact"](
                artifact_id=artifact_id, start_line=start_line, end_line=end_line
            )
        )

    # 行の数え方はエディタと同じ（最後の改行の後ろは行に数えない）
    assert (
        total
        == part_total
        == source.count("\n") + (0 if source.endswith("\n") or not source else 1)
    )
    assert [number for number, _ in every] == list(range(1, total + 1))
    texts = [text for _, text in every]
    assert "\n".join(texts) + ("\n" if source.endswith("\n") else "") == source
    last = total if end_line is None else min(end_line, total)
    assert part == [(number, texts[number - 1]) for number in range(start_line, last + 1)]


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


@settings(max_examples=120, deadline=None)
@given(source=sources_with_lines().filter(bool), data=st.data(), new_string=lines)
def test_読んだ原稿から取った1か所に決まる文字列で_置き換えられる(
    source: str, data: st.DataObject, new_string: str
) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        repo, tools, artifact_id = _tools_with(tmp, source)
        read = tools["read_html_artifact"](artifact_id=artifact_id)
        # 行番号を外して読んだとおりの文字列から取る（最後の改行は読んだ結果に出ない）
        shown = "\n".join(text for _, text in _rows(read)[1])
        start, end = sorted(data.draw(st.tuples(*[st.integers(0, len(shown))] * 2)))
        old_string = _unique_span(shown, source, start, end)

        result = asyncio.run(
            tools["edit_html_artifact"](
                SimpleNamespace(run_id="run-1"),
                artifact_id,
                _hash_in(read),
                old_string=old_string,
                new_string=new_string,
            )
        )

        assert not result.startswith(REFUSED), result
        assert repo.get(artifact_id).source == source.replace(old_string, new_string, 1)


# 改行の種類・制御文字・結合文字・絵文字を混ぜる（対になっていないサロゲートは UTF-8 で書けないので含めない）
texts = st.lists(
    st.one_of(
        st.sampled_from(["\r", "\n", "\r\n", "\t", "\x1b", "e\u0301", "\u200d", "\ufeff", "😀"]),
        st.text(st.characters(exclude_characters="\x00", exclude_categories=["Cs"]), max_size=4),
    ),
    max_size=10,
).map("".join)


@settings(max_examples=60, deadline=None)
@given(html=texts)
def test_同じ原稿のcontent_hashは_何度読んでも変わらない(html: str) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        repo = ArtifactRepository(Path(tmp), kind=HTML)
        tools = {t.__name__: t for t in html_tools(repo=repo, check=_no_problems)}
        written = asyncio.run(
            tools["write_html_artifact"](SimpleNamespace(run_id="run-1"), title="題", html=html)
        )
        artifact_id = re.search(r'"artifact_id": "([^"]+)"', written).group(1)
        hash_when_written = re.search(r'"content_hash": "(\w+)"', written).group(1)

        reads = [tools["read_html_artifact"](artifact_id=artifact_id) for _ in range(2)]

        assert repo.get(artifact_id).source == html
        assert [re.search(r"content_hash (\w+)", read).group(1) for read in reads] == [
            hash_when_written,
            hash_when_written,
        ]


def test_どんなIDを渡されても_教材の置き場所の外を読み書きしない(tmp_path: Path) -> None:
    root = tmp_path / "materials"
    repo = ArtifactRepository(root, kind=HTML)
    tools = {t.__name__: t for t in html_tools(repo=repo, check=_no_problems)}
    real_id = repo.create(title="本物", source="本物")
    # 置き場所の外に、教材と同じ形のフォルダを置く（外を読んだら、この教材が返ってくる）
    outside_id = ArtifactRepository(tmp_path / "outside", kind=HTML).create(title="外", source="外")
    before = _tree(tmp_path)
    segments = st.sampled_from(
        ["..", ".", "", "outside", "materials", real_id, outside_id, str(tmp_path)]
    )
    ids = st.one_of(
        st.text(),
        st.lists(segments, min_size=1, max_size=4).flatmap(
            lambda parts: st.sampled_from(["/", "\\"]).map(lambda sep: sep.join(parts))
        ),
        st.sampled_from(
            [
                real_id.upper(),
                f"{{{real_id}}}",
                f"urn:uuid:{real_id}",
                real_id.replace("-", ""),
                f" {real_id}",
                f"{real_id}/",
                f"{real_id}/manifest.json",
                outside_id,
                str(tmp_path / "outside" / outside_id),
                str(uuid.uuid4()),
                "",
                "a" * 5000,
                "0" * 32 + "/" * 300,
            ]
        ),
    )

    @settings(max_examples=200, deadline=None)
    @given(artifact_id=ids)
    def check(artifact_id: str) -> None:
        if artifact_id == real_id:
            return
        assert repo.get(artifact_id) is None
        assert repo.get_checkpoint(artifact_id, 1) is None
        with pytest.raises(KeyError):
            repo.add_checkpoint(artifact_id, source="書き換え")
        assert tools["read_html_artifact"](artifact_id=artifact_id).startswith("変更していません:")
        assert asyncio.run(
            tools["rewrite_html_artifact"](
                SimpleNamespace(run_id="run-1"), artifact_id, base_hash="", html="書き換え"
            )
        ).startswith("変更していません:")
        assert _tree(tmp_path) == before

    check()
    assert repo.get(real_id).source == "本物"
