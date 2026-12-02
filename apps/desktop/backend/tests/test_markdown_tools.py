"""チャットの AI に渡すテキスト教材のツール（読む・書く・置き換える・書き直す・前のチェックポイントに戻す）のテスト"""

import asyncio
import json
import re
import time
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from quri_desktop_backend.artifacts import HTML, MARKDOWN, ArtifactRepository
from quri_desktop_backend.markdown.tools import VISIBLE_MARKDOWN_TOOLS, markdown_tools

TEXT = "# 二分探索\n\n探す範囲を半分にする。\n\n## 例\n\n範囲を半分にする。\n"


@pytest.fixture
def repo(tmp_path: Path) -> ArtifactRepository:
    return ArtifactRepository(tmp_path / "materials", kind=MARKDOWN)


def _tools(repo: ArtifactRepository) -> dict:
    return {t.__name__: t for t in markdown_tools(repo=repo)}


def _ctx(run_id: str = "run-1") -> Any:
    return SimpleNamespace(run_id=run_id)


def _run(result: Any) -> Any:
    return json.loads(asyncio.run(result))


def _content_hash(tools: dict, artifact_id: str) -> str:
    """read_markdown_artifact の先頭にある、直すときに渡す content_hash"""
    header = tools["read_markdown_artifact"](artifact_id=artifact_id).split("\n")[0]
    return re.search(r"content_hash (\w+)", header).group(1)


def _problems(repo: ArtifactRepository, markdown: str) -> list[str]:
    return _run(_tools(repo)["write_markdown_artifact"](_ctx(), title="題", markdown=markdown))[
        "problems"
    ]


def test_新しく書くと_行数と問題と一緒に1つ目のチェックポイントとして保存する(
    repo: ArtifactRepository,
) -> None:
    tools = _tools(repo)

    result = _run(tools["write_markdown_artifact"](_ctx(), title="二分探索", markdown=TEXT))

    assert repo.get_checkpoint(result["artifact_id"], 1) == TEXT
    assert result["content_hash"] == _content_hash(tools, result["artifact_id"])
    assert result | {"artifact_id": None, "content_hash": None} == {
        "artifact_id": None,
        "kind": "markdown",
        "title": "二分探索",
        "checkpoint": 1,
        "content_hash": None,
        "lines": 7,
        "problems": [],
    }


def test_外を指す画像は_読み込まれないことを行番号と一緒に問題として返す(
    repo: ArtifactRepository,
) -> None:
    problems = _problems(
        repo,
        "![図](https://example.com/a.png)\n"
        "![図](//example.com/a.png)\n"
        "[![図](a.png)](https://example.com/)\n",
    )

    assert problems == [
        "行 1: 画像 https://example.com/a.png は読み込まれず、代わりの文字が出る（外の画像は使えない）",
        "行 2: 画像 //example.com/a.png は読み込まれず、代わりの文字が出る（外の画像は使えない）",
        "行 3: 画像 a.png は読み込まれず、代わりの文字が出る（外の画像は使えない）",
    ]


def test_生のHTMLは_描かれないことを行番号と一緒に問題として返す(
    repo: ArtifactRepository,
) -> None:
    problems = _problems(repo, "<details>\n答えは 3\n</details>\n\n改行<br>する\n")

    assert problems == [
        "行 1: 生の HTML（<details>）は描かれない（Markdown で書く）",
        "行 3: 生の HTML（</details>）は描かれない（Markdown で書く）",
        "行 5: 生の HTML（<br>）は描かれない（Markdown で書く）",
    ]


def test_コードの中の例や_data_の画像や_URLの自動リンクや不等号は問題にしない(
    repo: ArtifactRepository,
) -> None:
    problems = _problems(
        repo,
        "```markdown\n![図](https://example.com/a.png)\n<br>\n```\n\n"
        "`<div>` と `![図](a.png)` は書かない。\n\n"
        "![点](data:image/png;base64,iVBORw0KGgo=)\n\n"
        "<https://example.com/> を見る。$a<b$ かつ $c>d$。\n",
    )

    assert problems == []


def test_長さの違うバッククォートで囲んだ部分もコードとして扱い_閉じないバッククォートは文字として扱う(
    repo: ArtifactRepository,
) -> None:
    problems = _problems(repo, "``a ` <br>`` と ` <hr> ``\n")

    assert problems == ["行 1: 生の HTML（<hr>）は描かれない（Markdown で書く）"]


@pytest.mark.parametrize("line", ["a" + "`" * 50_000, "![" * 100_000, "<a " * 50_000])
def test_同じ記号が何万も続く行も_すぐに確かめ終える(repo: ArtifactRepository, line: str) -> None:
    started = time.perf_counter()
    _problems(repo, f"{line}\n")

    assert time.perf_counter() - started < 1


def test_行番号を付けて読み_範囲を指定すると一部だけ返す(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    tools = _tools(repo)

    header, *body = tools["read_markdown_artifact"](
        artifact_id=artifact_id, start_line=3, end_line=5
    ).split("\n")

    assert re.fullmatch(r"「二分探索」 チェックポイント 1（全 7 行、content_hash \w{12}）", header)
    assert body == ["    3\t探す範囲を半分にする。", "    4\t", "    5\t## 例"]


def test_文字列を置き換えると新しいチェックポイントになり_1か所に決まらなければ変えない(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    tools = _tools(repo)
    edit = tools["edit_markdown_artifact"]
    base = _content_hash(tools, artifact_id)

    ambiguous = asyncio.run(edit(_ctx(), artifact_id, base, old_string="半分", new_string="x"))
    result = _run(edit(_ctx(), artifact_id, base, old_string="## 例", new_string="## 解く例"))

    assert ambiguous.startswith("変更していません")
    assert result["checkpoint"] == 2
    assert repo.get_checkpoint(artifact_id, 2) == TEXT.replace("## 例", "## 解く例")


def test_丸ごと書き直すと_新しいチェックポイントになる(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT)
    tools = _tools(repo)

    result = _run(
        tools["rewrite_markdown_artifact"](
            _ctx(),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            markdown="# 書き直した\n",
        )
    )

    assert (result["checkpoint"], result["lines"]) == (2, 1)
    assert repo.get(artifact_id).source == "# 書き直した\n"


def test_前のチェックポイントに戻すと_その原稿を新しいチェックポイントとして保存する(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=TEXT, run_id="run-0")
    repo.add_checkpoint(artifact_id, source="# 直した\n", run_id="run-1")

    result = _run(
        _tools(repo)["restore_markdown_artifact_checkpoint"](
            _ctx("run-2"), artifact_id=artifact_id, checkpoint=1
        )
    )

    assert result["checkpoint"] == 3
    assert repo.get_checkpoint(artifact_id, 3) == TEXT


def test_一覧は新しく直した順に_IDと題とチェックポイントと行数を返し_HTMLの教材は含めない(
    tmp_path: Path, repo: ArtifactRepository
) -> None:
    first = repo.create(title="二分探索", source=TEXT)
    second = repo.create(title="一行", source="一行")
    repo.add_checkpoint(first, source=TEXT)
    ArtifactRepository(tmp_path / "materials", kind=HTML).create(title="押す", source="<p></p>")

    result = json.loads(_tools(repo)["list_markdown_artifacts"]())

    assert result == [
        {"artifact_id": first, "title": "二分探索", "checkpoint": 2, "lines": 7},
        {"artifact_id": second, "title": "一行", "checkpoint": 1, "lines": 1},
    ]


def test_ないテキスト教材を指したときは_一覧のツールを示して変えずに断る(
    repo: ArtifactRepository,
) -> None:
    tools = _tools(repo)

    assert "見つかりません" in tools["read_markdown_artifact"](artifact_id="missing")
    edited = asyncio.run(
        tools["edit_markdown_artifact"](_ctx(), "missing", "0", old_string="a", new_string="b")
    )
    assert edited.startswith("変更していません")
    assert "list_markdown_artifacts" in edited


def test_30万文字を超える原稿は_保存せずに断る(repo: ArtifactRepository) -> None:
    tools = _tools(repo)
    at_limit = "あ" * 300_000

    too_long = asyncio.run(
        tools["write_markdown_artifact"](_ctx(), title="長い", markdown=at_limit + "x")
    )
    accepted = _run(tools["write_markdown_artifact"](_ctx(), title="ちょうど", markdown=at_limit))
    grown = asyncio.run(
        tools["edit_markdown_artifact"](
            _ctx(),
            accepted["artifact_id"],
            accepted["content_hash"],
            old_string="あ" * 300_000,
            new_string="い" * 300_001,
        )
    )

    assert too_long.startswith("変更していません")
    assert "300000" in too_long
    assert grown.startswith("変更していません")
    assert [m.id for m in repo.recent()] == [accepted["artifact_id"]]
    assert repo.get(accepted["artifact_id"]).current_checkpoint == 1


def test_書き方には_生のHTMLと外の画像を使わないことと図の書き方の読み込み方が含まれる(
    repo: ArtifactRepository,
) -> None:
    guide = _tools(repo)["read_markdown_artifact_guide"]()

    assert "生の HTML" in guide
    assert "外の画像" in guide
    assert "quri-figure" in guide
    assert "load_capability" in guide


def test_画面に出すツールは_教材を書き換えるツールだけ(repo: ArtifactRepository) -> None:
    names = set(_tools(repo))

    assert set(VISIBLE_MARKDOWN_TOOLS) == names - {
        "read_markdown_artifact_guide",
        "list_markdown_artifacts",
        "read_markdown_artifact",
    }
