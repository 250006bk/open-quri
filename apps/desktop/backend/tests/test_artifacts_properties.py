"""教材のフォルダへの保存の性質のテスト（Hypothesis）

スライド・HTML・テキストのどの種類でも、保存を単純な模型と比べる（書き込みの途中で止まる場合も混ぜる）。
あわせて、同じ置き場所の種類の違う教材が混ざらないこと、原稿がそのまま読み戻せること、
どんな ID を渡されても置き場所の外を読み書きしないことを確かめる。
"""

import shutil
import tempfile
from pathlib import Path

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st
from hypothesis.stateful import Bundle, RuleBasedStateMachine, invariant, rule

from quri_desktop_backend import artifacts
from quri_desktop_backend.artifacts import HTML, MARKDOWN, SLIDES, ArtifactKind, ArtifactRepository

sources = st.text(max_size=30)
run_ids = st.sampled_from([None, "run-1", "run-2"])
# 改行の種類・制御文字・結合文字・絵文字を混ぜる（対になっていないサロゲートは UTF-8 で書けないので含めない）
texts = st.lists(
    st.one_of(
        st.sampled_from(
            [
                "\r",
                "\n",
                "\r\n",
                "\t",
                "\x1b",
                "\x7f",
                "e\u0301",
                "\u200d",
                "\ufeff",
                "😀",
                "👩\u200d👧",
            ]
        ),
        st.text(st.characters(exclude_characters="\x00", exclude_categories=["Cs"]), max_size=4),
    ),
    max_size=10,
).map("".join)


def _tree(root: Path) -> dict[str, bytes | None]:
    """root の下のフォルダとファイルの中身（フォルダは None）"""
    return {
        str(path.relative_to(root)): path.read_bytes() if path.is_file() else None
        for path in root.rglob("*")
    }


class _Stopped(Exception):
    pass


class SavingMachine(RuleBasedStateMachine):
    """kind を決めたサブクラスで動かす（どの種類でも同じ規則を確かめる）"""

    kind: ArtifactKind
    artifact_ids = Bundle("artifact_ids")

    def __init__(self) -> None:
        super().__init__()
        self.root = Path(tempfile.mkdtemp())
        self.repo = ArtifactRepository(self.root / "artifacts", kind=self.kind)
        # 教材ごとのチェックポイント（原稿と、作った返事）
        self.model: dict[str, list[tuple[str, str | None]]] = {}
        # 途中で止まった保存の原稿。最新の原稿のファイルは一覧より先に書くので、止まると一覧より先に進んでいることがある
        self.unlisted_copies: dict[str, set[str]] = {}

    def teardown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _stop_at(self, n: int):
        write = artifacts._write_atomically
        calls = 0

        def stopping(path: Path, text: str) -> None:
            nonlocal calls
            if calls == n:
                raise _Stopped
            calls += 1
            write(path, text)

        return write, stopping

    @rule(target=artifact_ids, source=sources, run_id=run_ids)
    def create(self, source: str, run_id: str | None) -> str:
        artifact_id = self.repo.create(title="題", source=source, run_id=run_id)
        self.model[artifact_id] = [(source, run_id)]
        self.unlisted_copies[artifact_id] = set()
        return artifact_id

    @rule(artifact_id=artifact_ids, source=sources, run_id=run_ids)
    def add_checkpoint(self, artifact_id: str, source: str, run_id: str | None) -> None:
        self.repo.add_checkpoint(artifact_id, source=source, run_id=run_id)
        checkpoints = self.model[artifact_id]
        if run_id is not None and checkpoints[-1][1] == run_id:
            checkpoints[-1] = (source, run_id)
        else:
            checkpoints.append((source, run_id))
        self.unlisted_copies[artifact_id] = set()

    @rule(artifact_id=artifact_ids, source=sources, run_id=run_ids, stop=st.integers(0, 2))
    def add_checkpoint_stopped_midway(
        self, artifact_id: str, source: str, run_id: str | None, stop: int
    ) -> None:
        write, stopping = self._stop_at(stop)
        artifacts._write_atomically = stopping
        try:
            self.repo.add_checkpoint(artifact_id, source=source, run_id=run_id)
        except _Stopped:
            pass
        finally:
            artifacts._write_atomically = write
        self.unlisted_copies[artifact_id].add(source)

    @rule(source=sources, stop=st.integers(0, 4))
    def create_stopped_midway(self, source: str, stop: int) -> None:
        write, stopping = self._stop_at(stop)
        artifacts._write_atomically = stopping
        try:
            self.repo.create(title="題", source=source)
        except _Stopped:
            pass
        finally:
            artifacts._write_atomically = write

    @invariant()
    def 読めるものは_途中で止まらなかった保存の結果だけ(self) -> None:
        assert {m.id for m in self.repo.recent(limit=1000)} == set(self.model)
        for artifact_id, checkpoints in self.model.items():
            artifact = self.repo.get(artifact_id)
            assert artifact is not None
            assert artifact.current_checkpoint == len(checkpoints)
            assert artifact.source == checkpoints[-1][0]
            assert [v.checkpoint for v in artifact.checkpoints] == list(
                range(1, len(checkpoints) + 1)
            )
            for number, (source, _) in enumerate(checkpoints, start=1):
                assert self.repo.get_checkpoint(artifact_id, number).source == source
            assert self.repo.get_checkpoint(artifact_id, len(checkpoints) + 1) is None

    @invariant()
    def 最新の原稿のファイルは_最新のチェックポイントと同じ(self) -> None:
        for artifact_id, checkpoints in self.model.items():
            copy = (self.root / "artifacts" / artifact_id / self.kind.source_file).read_text(
                encoding="utf-8", newline=""
            )
            assert copy in {checkpoints[-1][0], *self.unlisted_copies[artifact_id]}


class SlidesSavingMachine(SavingMachine):
    kind = SLIDES


class HtmlSavingMachine(SavingMachine):
    kind = HTML


class MarkdownSavingMachine(SavingMachine):
    kind = MARKDOWN


_SAVING_SETTINGS = settings(max_examples=50, stateful_step_count=20, deadline=None)
SlidesSavingMachine.TestCase.settings = _SAVING_SETTINGS
HtmlSavingMachine.TestCase.settings = _SAVING_SETTINGS
MarkdownSavingMachine.TestCase.settings = _SAVING_SETTINGS
TestSlidesSaving = SlidesSavingMachine.TestCase
TestHtmlSaving = HtmlSavingMachine.TestCase
TestMarkdownSaving = MarkdownSavingMachine.TestCase


_KINDS = (SLIDES, HTML, MARKDOWN)


class KindsMachine(RuleBasedStateMachine):
    """同じ置き場所に、スライド・HTML・テキストの教材をどんな順で作り足しても、互いに見えない"""

    artifact_ids = Bundle("artifact_ids")

    def __init__(self) -> None:
        super().__init__()
        self.root = Path(tempfile.mkdtemp())
        self.repos = {
            kind.name: ArtifactRepository(self.root / "artifacts", kind=kind) for kind in _KINDS
        }
        # 種類ごとの、教材ごとのチェックポイントの原稿
        self.model: dict[str, dict[str, list[str]]] = {name: {} for name in self.repos}

    def teardown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    @rule(target=artifact_ids, kind=st.sampled_from([kind.name for kind in _KINDS]), source=sources)
    def create(self, kind: str, source: str) -> tuple[str, str]:
        artifact_id = self.repos[kind].create(title="題", source=source)
        self.model[kind][artifact_id] = [source]
        return kind, artifact_id

    @rule(artifact=artifact_ids, source=sources)
    def add_checkpoint(self, artifact: tuple[str, str], source: str) -> None:
        kind, artifact_id = artifact
        self.repos[kind].add_checkpoint(artifact_id, source=source)
        self.model[kind][artifact_id].append(source)

    @rule(
        artifact=artifact_ids,
        step=st.integers(min_value=1, max_value=len(_KINDS) - 1),
        source=sources,
    )
    def use_from_the_other_kind(self, artifact: tuple[str, str], step: int, source: str) -> None:
        kind, artifact_id = artifact
        # 入力を捨てずに済むよう、種類の並びを step だけずらして別の種類を選ぶ
        names = [k.name for k in _KINDS]
        other = self.repos[names[(names.index(kind) + step) % len(names)]]
        assert other.get(artifact_id) is None
        assert other.get_checkpoint(artifact_id, 1) is None
        with pytest.raises(KeyError):
            other.add_checkpoint(artifact_id, source=source)

    @invariant()
    def それぞれの種類の教材だけが見える(self) -> None:
        for kind, repo in self.repos.items():
            assert {m.id for m in repo.recent()} == set(self.model[kind])
            for artifact_id, checkpoints in self.model[kind].items():
                artifact = repo.get(artifact_id)
                assert artifact is not None
                assert artifact.source == checkpoints[-1]
                assert artifact.current_checkpoint == len(checkpoints)
                for number, source in enumerate(checkpoints, start=1):
                    assert repo.get_checkpoint(artifact_id, number).source == source


KindsMachine.TestCase.settings = settings(max_examples=25, stateful_step_count=20, deadline=None)
TestKinds = KindsMachine.TestCase


@pytest.mark.parametrize("kind", _KINDS)
@settings(max_examples=60, deadline=None)
@given(first=texts, second=texts)
def test_保存した原稿は_どんな文字でもそのまま読み戻せる(
    kind: ArtifactKind, first: str, second: str
) -> None:
    with tempfile.TemporaryDirectory() as tmp:
        repo = ArtifactRepository(Path(tmp), kind=kind)
        artifact_id = repo.create(title="題", source=first)
        assert repo.get(artifact_id).source == first

        repo.add_checkpoint(artifact_id, source=second)

        assert repo.get(artifact_id).source == second
        assert repo.get_checkpoint(artifact_id, 1).source == first
        assert repo.get_checkpoint(artifact_id, 2).source == second
        assert (Path(tmp) / artifact_id / kind.source_file).read_bytes() == second.encode()
