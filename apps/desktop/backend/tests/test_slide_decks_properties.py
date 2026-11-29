"""教材のフォルダへの保存を、単純な模型と比べる状態機械のテスト（Hypothesis）。書き込みの途中で止まる場合も混ぜる"""

import shutil
import tempfile
from pathlib import Path

from hypothesis import settings
from hypothesis import strategies as st
from hypothesis.stateful import Bundle, RuleBasedStateMachine, invariant, rule

from quri_desktop_backend import slide_decks
from quri_desktop_backend.slide_decks import SlideDeckRepository

markdowns = st.text(max_size=30)


class _Stopped(Exception):
    pass


class SavingMachine(RuleBasedStateMachine):
    decks = Bundle("decks")

    def __init__(self) -> None:
        super().__init__()
        self.root = Path(tempfile.mkdtemp())
        self.repo = SlideDeckRepository(self.root / "materials")
        # 教材ごとのチェックポイントの原稿
        self.model: dict[str, list[str]] = {}

    def teardown(self) -> None:
        shutil.rmtree(self.root, ignore_errors=True)

    def _stop_at(self, n: int):
        write = slide_decks._write_atomically
        calls = 0

        def stopping(path: Path, text: str) -> None:
            nonlocal calls
            if calls == n:
                raise _Stopped
            calls += 1
            write(path, text)

        return write, stopping

    @rule(target=decks, markdown=markdowns)
    def create(self, markdown: str) -> str:
        deck_id = self.repo.create(title="題", markdown=markdown)
        self.model[deck_id] = [markdown]
        return deck_id

    @rule(deck_id=decks, markdown=markdowns)
    def add_checkpoint(self, deck_id: str, markdown: str) -> None:
        self.repo.add_checkpoint(deck_id, markdown=markdown)
        self.model[deck_id].append(markdown)

    @rule(deck_id=decks, markdown=markdowns, stop=st.integers(0, 2))
    def add_checkpoint_stopped_midway(self, deck_id: str, markdown: str, stop: int) -> None:
        write, stopping = self._stop_at(stop)
        slide_decks._write_atomically = stopping
        try:
            self.repo.add_checkpoint(deck_id, markdown=markdown)
        except _Stopped:
            pass
        finally:
            slide_decks._write_atomically = write

    @rule(markdown=markdowns, stop=st.integers(0, 4))
    def create_stopped_midway(self, markdown: str, stop: int) -> None:
        write, stopping = self._stop_at(stop)
        slide_decks._write_atomically = stopping
        try:
            self.repo.create(title="題", markdown=markdown)
        except _Stopped:
            pass
        finally:
            slide_decks._write_atomically = write

    @invariant()
    def 読めるものは_途中で止まらなかった保存の結果だけ(self) -> None:
        materials = self.root / "materials"
        folders = materials.iterdir() if materials.exists() else []
        assert {f.name for f in folders if self.repo.get(f.name) is not None} == set(self.model)
        for deck_id, checkpoints in self.model.items():
            deck = self.repo.get(deck_id)
            assert deck is not None
            assert deck.current_checkpoint == len(checkpoints)
            assert deck.markdown == checkpoints[-1]
            assert [v.checkpoint for v in deck.checkpoints] == list(range(1, len(checkpoints) + 1))
            for number, markdown in enumerate(checkpoints, start=1):
                assert self.repo.get_checkpoint(deck_id, number) == markdown
            assert self.repo.get_checkpoint(deck_id, len(checkpoints) + 1) is None


SavingMachine.TestCase.settings = settings(max_examples=60, stateful_step_count=20, deadline=None)
TestSaving = SavingMachine.TestCase
