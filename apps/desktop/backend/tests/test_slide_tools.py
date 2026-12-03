"""チャットの AI に渡すスライドのツール（読む・書く・置き換える・挿入・削除・前のチェックポイントに戻す）のテスト"""

import asyncio
import json
import re
from pathlib import Path
from typing import Any

import pytest

from quri_desktop_backend.artifacts import SLIDES, ArtifactRepository
from quri_desktop_backend.slides.tools import slide_tools
from tests.artifact_tool_helpers import ctx, refusal, run

FRONT = "---\nmarp: true\ntheme: meridian\n---\n"
DECK = f"{FRONT}\n## 表紙\n\n---\n\n## 二枚目\n\n本文\n\n---\n\n## 三枚目\n"
OK: dict[str, Any] = {"overflowing": [], "invalidFigures": [], "figureIssues": []}


class FakeCheck:
    def __init__(self, report: dict[str, Any] | None = None) -> None:
        self.report = report or OK
        self.checked: list[str] = []

    async def __call__(self, markdown: str) -> dict[str, Any]:
        self.checked.append(markdown)
        return self.report


@pytest.fixture
def repo(tmp_path: Path) -> ArtifactRepository:
    return ArtifactRepository(tmp_path / "artifacts", kind=SLIDES)


def _tools(repo: ArtifactRepository, check: FakeCheck | None = None) -> dict:
    return {t.__name__: t for t in slide_tools(repo=repo, check=check or FakeCheck())}


def _content_hash(tools: dict, artifact_id: str) -> str:
    """read_slide_artifact の先頭にある、直すときに渡す content_hash"""
    header = tools["read_slide_artifact"](artifact_id=artifact_id).split("\n")[0]
    return re.search(r"content_hash (\w+)", header).group(1)


def test_新しく書くと_描いて測った結果と一緒に1つ目のチェックポイントとして保存する(
    repo: ArtifactRepository,
) -> None:
    check = FakeCheck({**OK, "overflowing": [2]})
    tools = _tools(repo, check)

    result = run(tools["write_slide_artifact"](ctx(), markdown=DECK, title="第1週"))

    assert check.checked == [DECK]
    assert repo.get_checkpoint(result["artifact_id"], 1).source == DECK
    assert result["content_hash"] == _content_hash(tools, result["artifact_id"])
    assert result | {"artifact_id": None, "content_hash": None} == {
        "status": "saved",
        "artifact_id": None,
        "content_hash": None,
        "kind": "slides",
        "title": "第1週",
        "checkpoint": 1,
        "slide_count": 3,
        "problems": ["スライド 2: 枠からはみ出している"],
    }


def test_番号を付けて読み_範囲を指定すると一部だけ返す(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)

    header, body = tools["read_slide_artifact"](artifact_id=artifact_id, start=2, end=2).split(
        "\n\n", 1
    )
    assert re.fullmatch(r"「第1週」 チェックポイント 1（全 3 枚、content_hash \w{12}）", header)
    assert body == "[スライド 2]\n## 二枚目\n\n本文"
    assert "[front matter]\n---\nmarp: true" in tools["read_slide_artifact"](
        artifact_id=artifact_id
    )


def test_文字列を置き換えると新しいチェックポイントになる(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)

    result = run(
        tools["edit_slide_artifact"](
            ctx(),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            old_string="本文",
            new_string="直した本文",
        )
    )

    assert result["checkpoint"] == 2
    assert repo.get_checkpoint(artifact_id, 2).source == DECK.replace("本文", "直した本文")


def test_置き換える文字列が見つからないか2か所以上なら変えない(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)
    edit = tools["edit_slide_artifact"]

    base = _content_hash(tools, artifact_id)
    missing = refusal(
        edit(ctx(), artifact_id, base, old_string="ない", new_string="x"), "old_string_not_found"
    )
    ambiguous = refusal(
        edit(ctx(), artifact_id, base, old_string="枚目", new_string="x"), "old_string_ambiguous"
    )

    assert "見つかりません" in missing
    assert "2 か所" in ambiguous
    assert repo.get(artifact_id).current_checkpoint == 1


def test_読んだ後に原稿が変わっていたら変えない(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)
    base = _content_hash(tools, artifact_id)
    repo.add_checkpoint(artifact_id, source=DECK + "\n")

    result = refusal(
        tools["edit_slide_artifact"](ctx(), artifact_id, base, old_string="本文", new_string="x"),
        "stale",
    )

    assert "読んだ後に原稿が変わっています" in result
    assert repo.get(artifact_id).current_checkpoint == 2


def test_指定した番号の後ろにスライドを挿入する(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)

    result = run(
        tools["insert_slides"](
            ctx(),
            artifact_id,
            _content_hash(tools, artifact_id),
            after=1,
            markdown="## 足した一枚\n\n---\n\n## 足した二枚",
        )
    )

    assert result["slide_count"] == 5
    assert "## 表紙\n\n---\n\n## 足した一枚\n\n---\n\n## 足した二枚\n\n---\n\n## 二枚目" in (
        repo.get_checkpoint(artifact_id, 2).source
    )


def test_挿入する位置が範囲の外なら変えない(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)

    result = refusal(
        tools["insert_slides"](
            ctx(), artifact_id, _content_hash(tools, artifact_id), after=4, markdown="## 足す"
        ),
        "invalid_range",
    )

    assert "0〜3" in result
    assert repo.get(artifact_id).current_checkpoint == 1


def test_指定した範囲のスライドを削除し_すべては消させない(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)

    base = _content_hash(tools, artifact_id)
    refusal(
        tools["delete_slides"](ctx("run-1"), artifact_id, base, start=1, end=3), "would_delete_all"
    )
    out_of_range = refusal(
        tools["delete_slides"](ctx("run-1"), artifact_id, base, start=3, end=4), "invalid_range"
    )
    assert "1〜3" in out_of_range
    result = run(tools["delete_slides"](ctx("run-1"), artifact_id, base, start=2))

    assert result["slide_count"] == 2
    assert repo.get_checkpoint(artifact_id, 2).source == f"{FRONT}\n## 表紙\n\n---\n\n## 三枚目\n"


def test_同じ返事の中の変更は1つのチェックポイントにまとまる(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK, run_id="run-0")
    tools = _tools(repo)
    edit = tools["edit_slide_artifact"]

    first = run(
        edit(
            ctx("run-1"),
            artifact_id,
            _content_hash(tools, artifact_id),
            old_string="二枚目",
            new_string="2枚目",
        )
    )
    second = run(
        edit(
            ctx("run-1"),
            artifact_id,
            first["content_hash"],
            old_string="三枚目",
            new_string="3枚目",
        )
    )

    assert (first["checkpoint"], second["checkpoint"]) == (2, 2)
    assert "## 2枚目" in repo.get_checkpoint(artifact_id, 2).source
    assert "## 3枚目" in repo.get_checkpoint(artifact_id, 2).source


def test_前のチェックポイントに戻すと_その原稿を新しいチェックポイントとして保存する(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="第1週", source=DECK, run_id="run-0")
    repo.add_checkpoint(artifact_id, source=DECK + "\n", run_id="run-1")
    tools = _tools(repo)

    result = run(
        tools["restore_slide_artifact_checkpoint"](
            ctx("run-2"), artifact_id=artifact_id, checkpoint=1
        )
    )

    assert result["checkpoint"] == 3
    assert repo.get_checkpoint(artifact_id, 3).source == DECK


def test_一覧は新しく直した順に_IDと題とチェックポイントと枚数を返す(
    repo: ArtifactRepository,
) -> None:
    first = repo.create(title="第1週", source=DECK)
    second = repo.create(title="第2週", source=f"{FRONT}\n## 一枚\n")
    repo.add_checkpoint(first, source=DECK)

    result = json.loads(_tools(repo)["list_slide_artifacts"]())

    assert result == [
        {"artifact_id": first, "title": "第1週", "checkpoint": 2, "slide_count": 3},
        {"artifact_id": second, "title": "第2週", "checkpoint": 1, "slide_count": 1},
    ]


def test_書き方には図の形式を含めず_使う種類の書き方だけを読み込ませる(
    repo: ArtifactRepository,
) -> None:
    # 図の形式の JSON Schema 全部（約 25KB）は、使わない種類の分までスライドを書く間ずっと送り直される（#322）
    guide = _tools(repo)["read_slide_artifact_guide"]()

    assert "# スライドの原稿の書き方" in guide
    assert "<schema" not in guide
    assert "load_capability" in guide
    assert "`figure-<種類>`" in guide


def test_ないスライドを指したときは変えずに断る(repo: ArtifactRepository) -> None:
    tools = _tools(repo)

    assert "見つかりません" in tools["read_slide_artifact"](artifact_id="missing")
    assert "見つかりません" in refusal(
        tools["edit_slide_artifact"](ctx(), "missing", 1, old_string="a", new_string="b"),
        "not_found",
    )


def test_同じ原稿から同時に直しても_先の直しを消さず_後の直しは断る(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="第1週", source=DECK, run_id="run-0")

    class SlowCheck(FakeCheck):
        async def __call__(self, markdown: str) -> dict[str, Any]:
            await asyncio.sleep(0.01)
            return await super().__call__(markdown)

    tools = _tools(repo, SlowCheck())
    base = _content_hash(tools, artifact_id)
    edit = tools["edit_slide_artifact"]

    async def edit_both() -> list[str]:
        return await asyncio.gather(
            edit(ctx("run-1"), artifact_id, base, old_string="二枚目", new_string="2枚目"),
            edit(ctx("run-1"), artifact_id, base, old_string="三枚目", new_string="3枚目"),
        )

    first, second = asyncio.run(edit_both())

    assert json.loads(first)["checkpoint"] == 2
    assert json.loads(second)["reason"] == "stale"
    assert "## 2枚目" in repo.get(artifact_id).source


def test_一覧には_古い教材も含めてすべて出す(repo: ArtifactRepository) -> None:
    ids = {repo.create(title=f"第{n}週", source=DECK) for n in range(25)}

    result = json.loads(_tools(repo)["list_slide_artifacts"]())

    assert {item["artifact_id"] for item in result} == ids


class FailingCheck(FakeCheck):
    async def __call__(self, markdown: str) -> dict[str, Any]:
        raise RuntimeError("メインプロセスがスライドを描いて測れませんでした")


def test_測れなかったときは_新しいスライドを作らずに断る(repo: ArtifactRepository) -> None:
    tools = _tools(repo, FailingCheck())

    result = refusal(
        tools["write_slide_artifact"](ctx(), title="第1週", markdown=DECK), "check_failed"
    )

    assert "測れませんでした" in result
    assert repo.recent() == []


def test_測れなかったときは_チェックポイントを足さずに断る(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    base = _content_hash(_tools(repo), artifact_id)
    tools = _tools(repo, FailingCheck())

    refusal(
        tools["edit_slide_artifact"](ctx(), artifact_id, base, old_string="本文", new_string="x"),
        "check_failed",
    )

    assert repo.get(artifact_id).current_checkpoint == 1


def test_丸ごと書き直すと_新しいチェックポイントになる(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)
    tools = _tools(repo)
    rewritten = f"{FRONT}\n## 書き直した一枚目\n"

    result = run(
        tools["rewrite_slide_artifact"](
            ctx(),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            markdown=rewritten,
        )
    )

    assert result["checkpoint"] == 2
    assert repo.get(artifact_id).source == rewritten


def test_ないチェックポイントに戻そうとすると_あるチェックポイントの範囲を返す(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="第1週", source=DECK)

    result = refusal(
        _tools(repo)["restore_slide_artifact_checkpoint"](
            ctx(), artifact_id=artifact_id, checkpoint=5
        ),
        "checkpoint_not_found",
    )

    assert "チェックポイント 5 はありません" in result
    assert "1〜1" in result


def test_CRLFの原稿も_LFにそろえて保存し_スライドの番号が描画と合う(
    repo: ArtifactRepository,
) -> None:
    tools = _tools(repo)
    crlf = DECK.replace("\n", "\r\n")

    result = run(tools["write_slide_artifact"](ctx("run-1"), markdown=crlf, title="第1週"))
    artifact_id = result["artifact_id"]
    assert result["slide_count"] == 3
    assert repo.get_checkpoint(artifact_id, 1).source == DECK

    inserted = "## 足した一枚\r\n\r\n---\r\n\r\n## もう一枚"
    run(
        tools["insert_slides"](
            ctx("run-2"),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            after=1,
            markdown=inserted,
        )
    )
    run(
        tools["edit_slide_artifact"](
            ctx("run-3"),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            old_string="## 二枚目\r\n\r\n本文",
            new_string="## 二枚目\r\n\r\n直した本文",
        )
    )

    markdown = repo.get(artifact_id).source
    assert "\r" not in markdown
    assert "## 二枚目\n\n直した本文" in markdown
    assert tools["read_slide_artifact"](artifact_id=artifact_id).count("[スライド ") == 5


def test_描画の枚数と番号で数えた枚数が違えば_problemsで知らせる(
    repo: ArtifactRepository,
) -> None:
    # DECK は番号で数えると 3 枚。描画が 2 枚と返したら、番号で足す・消すツールが別のスライドを変えうる
    tools = _tools(repo, FakeCheck({**OK, "slides": 2}))

    result = run(tools["write_slide_artifact"](ctx(), markdown=DECK, title="第1週"))

    assert result["problems"] == [
        "スライドの区切りが描画と合わない（描画は 2 枚、番号では 3 枚）。「---」の前後に空行を置き、引用やリストの中の数式を見直す"
    ]


def test_描画の枚数と番号で数えた枚数が同じなら_problemsに出さない(
    repo: ArtifactRepository,
) -> None:
    tools = _tools(repo, FakeCheck({**OK, "slides": 3}))

    result = run(tools["write_slide_artifact"](ctx(), markdown=DECK, title="第1週"))

    assert result["problems"] == []
