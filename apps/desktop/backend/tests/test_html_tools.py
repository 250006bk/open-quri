"""チャットの AI に渡す HTML の教材のツール（読む・書く・置き換える・書き直す・前のチェックポイントに戻す）のテスト"""

import asyncio
import json
import re
from pathlib import Path
from types import SimpleNamespace
from typing import Any

import pytest

from quri_desktop_backend.artifacts import HTML, SLIDES, ArtifactRepository
from quri_desktop_backend.html.tools import VISIBLE_HTML_TOOLS, html_tools

PAGE = (
    "<!doctype html>\n"
    '<html lang="ja">\n'
    "<body><p>答え</p><button>確かめる</button><button>確かめる</button></body>\n"
    "</html>\n"
)
OK: dict[str, Any] = {
    "errors": [],
    "blocked": [],
    "textLength": 12,
    "overflowsWidth": False,
    "interactive": 2,
    "reported": True,
}


class FakeCheck:
    def __init__(self, report: dict[str, Any] | None = None) -> None:
        self.report = report or OK
        self.checked: list[str] = []

    async def __call__(self, html: str) -> dict[str, Any]:
        self.checked.append(html)
        return self.report


class FailingCheck(FakeCheck):
    def __init__(self, error: Exception) -> None:
        super().__init__()
        self.error = error

    async def __call__(self, html: str) -> dict[str, Any]:
        raise self.error


@pytest.fixture
def repo(tmp_path: Path) -> ArtifactRepository:
    return ArtifactRepository(tmp_path / "materials", kind=HTML)


def _tools(repo: ArtifactRepository, check: FakeCheck | None = None) -> dict:
    return {t.__name__: t for t in html_tools(repo=repo, check=check or FakeCheck())}


def _ctx(run_id: str = "run-1") -> Any:
    return SimpleNamespace(run_id=run_id)


def _run(result: Any) -> Any:
    return json.loads(asyncio.run(result))


def _content_hash(tools: dict, artifact_id: str) -> str:
    """read_html_artifact の先頭にある、直すときに渡す content_hash"""
    header = tools["read_html_artifact"](artifact_id=artifact_id).split("\n")[0]
    return re.search(r"content_hash (\w+)", header).group(1)


def test_新しく書くと_確かめた結果と一緒に1つ目のチェックポイントとして保存する(
    repo: ArtifactRepository,
) -> None:
    check = FakeCheck()
    tools = _tools(repo, check)

    result = _run(tools["write_html_artifact"](_ctx(), title="二分探索", html=PAGE))

    assert check.checked == [PAGE]
    assert repo.get_checkpoint(result["artifact_id"], 1) == PAGE
    assert result["content_hash"] == _content_hash(tools, result["artifact_id"])
    assert result | {"artifact_id": None, "content_hash": None} == {
        "artifact_id": None,
        "kind": "html",
        "title": "二分探索",
        "checkpoint": 1,
        "content_hash": None,
        "lines": 4,
        "reported": True,
        "problems": [],
    }


def test_確かめて見つかった問題を_直すための言葉にして返す(repo: ArtifactRepository) -> None:
    check = FakeCheck(
        {
            "errors": ["TypeError: answer is undefined"],
            "blocked": ["img-src https://example.com/a.png"],
            "textLength": 0,
            "overflowsWidth": True,
            "interactive": 0,
            "reported": False,
        }
    )

    result = _run(_tools(repo, check)["write_html_artifact"](_ctx(), title="題", html=PAGE))

    assert result["problems"] == [
        "スクリプトのエラー: TypeError: answer is undefined",
        "外から読み込もうとして止められた: img-src https://example.com/a.png（外部の読み込みは使えない）",
        "何も表示されていない",
        "幅 360px で横にはみ出している（教材の欄は狭くなることがある）",
        "操作できる部品（ボタンや入力欄）がない",
    ]


def test_確かめる間に結果が知らされなくても_問題にはせずreportedで返す(
    repo: ArtifactRepository,
) -> None:
    check = FakeCheck({**OK, "reported": False})

    result = _run(_tools(repo, check)["write_html_artifact"](_ctx(), title="題", html=PAGE))

    assert (result["reported"], result["problems"]) == (False, [])


def test_行番号を付けて読み_範囲を指定すると一部だけ返す(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    tools = _tools(repo)

    header, *body = tools["read_html_artifact"](
        artifact_id=artifact_id, start_line=2, end_line=3
    ).split("\n")

    assert re.fullmatch(r"「二分探索」 チェックポイント 1（全 4 行、content_hash \w{12}）", header)
    assert body == [
        '    2\t<html lang="ja">',
        "    3\t<body><p>答え</p><button>確かめる</button><button>確かめる</button></body>",
    ]
    assert tools["read_html_artifact"](artifact_id=artifact_id).split("\n")[1:] == [
        "    1\t<!doctype html>",
        '    2\t<html lang="ja">',
        "    3\t<body><p>答え</p><button>確かめる</button><button>確かめる</button></body>",
        "    4\t</html>",
    ]


def test_文字列を置き換えると_確かめてから新しいチェックポイントになる(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    check = FakeCheck()
    tools = _tools(repo, check)
    edited = PAGE.replace("答え", "直した答え")

    result = _run(
        tools["edit_html_artifact"](
            _ctx(),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            old_string="答え",
            new_string="直した答え",
        )
    )

    assert check.checked == [edited]
    assert result["checkpoint"] == 2
    assert repo.get_checkpoint(artifact_id, 2) == edited


def test_置き換える文字列が見つからないか2か所以上なら変えない(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    tools = _tools(repo)
    edit = tools["edit_html_artifact"]
    base = _content_hash(tools, artifact_id)

    missing = asyncio.run(edit(_ctx(), artifact_id, base, old_string="ない", new_string="x"))
    ambiguous = asyncio.run(edit(_ctx(), artifact_id, base, old_string="確かめる", new_string="x"))
    replaced_all = _run(
        edit(_ctx(), artifact_id, base, old_string="確かめる", new_string="x", replace_all=True)
    )

    assert missing.startswith("変更していません")
    assert "見つかりません" in missing
    assert ambiguous.startswith("変更していません")
    assert "2 か所" in ambiguous
    assert replaced_all["checkpoint"] == 2
    assert repo.get(artifact_id).source == PAGE.replace("確かめる", "x")


def test_読んだ後に原稿が変わっていたら変えない(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    tools = _tools(repo)
    base = _content_hash(tools, artifact_id)
    repo.add_checkpoint(artifact_id, source=PAGE + "\n")

    result = asyncio.run(
        tools["edit_html_artifact"](_ctx(), artifact_id, base, old_string="答え", new_string="x")
    )

    assert result.startswith("変更していません")
    assert "読んだ後に原稿が変わっています" in result
    assert repo.get(artifact_id).current_checkpoint == 2


def test_丸ごと書き直すと_新しいチェックポイントになる(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    tools = _tools(repo)
    rewritten = PAGE.replace("<p>答え</p>", "<p>書き直した</p>")

    result = _run(
        tools["rewrite_html_artifact"](
            _ctx(),
            artifact_id=artifact_id,
            base_hash=_content_hash(tools, artifact_id),
            html=rewritten,
        )
    )

    assert result["checkpoint"] == 2
    assert repo.get(artifact_id).source == rewritten


def test_前のチェックポイントに戻すと_その原稿を新しいチェックポイントとして保存する(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE, run_id="run-0")
    repo.add_checkpoint(artifact_id, source=PAGE + "\n", run_id="run-1")
    tools = _tools(repo)

    result = _run(
        tools["restore_html_artifact_checkpoint"](
            _ctx("run-2"), artifact_id=artifact_id, checkpoint=1
        )
    )

    assert result["checkpoint"] == 3
    assert repo.get_checkpoint(artifact_id, 3) == PAGE


def test_ないチェックポイントに戻そうとすると_あるチェックポイントの範囲を返す(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)

    result = asyncio.run(
        _tools(repo)["restore_html_artifact_checkpoint"](
            _ctx(), artifact_id=artifact_id, checkpoint=5
        )
    )

    assert result.startswith("変更していません")
    assert "チェックポイント 5 はありません" in result
    assert "1〜1" in result


def test_同じ返事の中の変更は1つのチェックポイントにまとまる(repo: ArtifactRepository) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE, run_id="run-0")
    tools = _tools(repo)
    edit = tools["edit_html_artifact"]

    first = _run(
        edit(
            _ctx("run-1"),
            artifact_id,
            _content_hash(tools, artifact_id),
            old_string="答え",
            new_string="こたえ",
        )
    )
    second = _run(
        edit(
            _ctx("run-1"),
            artifact_id,
            first["content_hash"],
            old_string="doctype",
            new_string="DOCTYPE",
        )
    )

    assert (first["checkpoint"], second["checkpoint"]) == (2, 2)
    assert repo.get_checkpoint(artifact_id, 2) == PAGE.replace("答え", "こたえ").replace(
        "doctype", "DOCTYPE"
    )


def test_同じ原稿から同時に直しても_先の直しを消さず_後の直しは断る(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE, run_id="run-0")

    class SlowCheck(FakeCheck):
        async def __call__(self, html: str) -> dict[str, Any]:
            await asyncio.sleep(0.01)
            return await super().__call__(html)

    tools = _tools(repo, SlowCheck())
    base = _content_hash(tools, artifact_id)
    edit = tools["edit_html_artifact"]

    async def edit_both() -> list[str]:
        return await asyncio.gather(
            edit(_ctx("run-1"), artifact_id, base, old_string="答え", new_string="こたえ"),
            edit(_ctx("run-1"), artifact_id, base, old_string="doctype", new_string="DOCTYPE"),
        )

    first, second = asyncio.run(edit_both())

    assert json.loads(first)["checkpoint"] == 2
    assert "読んだ後に原稿が変わっています" in second
    assert repo.get(artifact_id).source == PAGE.replace("答え", "こたえ")


def test_一覧は新しく直した順に_IDと題とチェックポイントと行数を返し_スライドは含めない(
    tmp_path: Path, repo: ArtifactRepository
) -> None:
    first = repo.create(title="二分探索", source=PAGE)
    second = repo.create(title="一行", source="<p>一行</p>")
    repo.add_checkpoint(first, source=PAGE)
    ArtifactRepository(tmp_path / "materials", kind=SLIDES).create(title="第1週", source="## 一")

    result = json.loads(_tools(repo)["list_html_artifacts"]())

    assert result == [
        {"artifact_id": first, "title": "二分探索", "checkpoint": 2, "lines": 4},
        {"artifact_id": second, "title": "一行", "checkpoint": 1, "lines": 1},
    ]


def test_ないHTMLの教材を指したときは変えずに断る(repo: ArtifactRepository) -> None:
    tools = _tools(repo)

    assert "見つかりません" in tools["read_html_artifact"](artifact_id="missing")
    edited = asyncio.run(
        tools["edit_html_artifact"](_ctx(), "missing", "0", old_string="a", new_string="b")
    )
    assert edited.startswith("変更していません")
    assert "list_html_artifacts" in edited


@pytest.mark.parametrize(
    "error", [RuntimeError("メインプロセスが確かめられませんでした"), TimeoutError()]
)
def test_確かめられなかったときは_新しい教材を作らずに断る(
    repo: ArtifactRepository, error: Exception
) -> None:
    result = asyncio.run(
        _tools(repo, FailingCheck(error))["write_html_artifact"](_ctx(), title="題", html=PAGE)
    )

    assert result.startswith("変更していません")
    assert repo.recent() == []


def test_確かめられなかったときは_チェックポイントを足さずに断る(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    base = _content_hash(_tools(repo), artifact_id)
    tools = _tools(repo, FailingCheck(TimeoutError()))

    result = asyncio.run(
        tools["edit_html_artifact"](_ctx(), artifact_id, base, old_string="答え", new_string="x")
    )

    assert result.startswith("変更していません")
    assert repo.get(artifact_id).current_checkpoint == 1


def test_30万文字を超えるHTMLは_確かめにも出さず保存もせずに断る(
    repo: ArtifactRepository,
) -> None:
    check = FakeCheck()
    tools = _tools(repo, check)
    at_limit = "<p>" + "あ" * (300_000 - len("<p></p>")) + "</p>"

    too_long = asyncio.run(tools["write_html_artifact"](_ctx(), title="長い", html=at_limit + "x"))
    accepted = _run(tools["write_html_artifact"](_ctx(), title="ちょうど", html=at_limit))

    assert too_long.startswith("変更していません")
    assert "300000" in too_long
    assert check.checked == [at_limit]
    assert [m.id for m in repo.recent()] == [accepted["artifact_id"]]


def test_直した結果が30万文字を超えるときも_チェックポイントを足さずに断る(
    repo: ArtifactRepository,
) -> None:
    artifact_id = repo.create(title="二分探索", source=PAGE)
    tools = _tools(repo)

    result = asyncio.run(
        tools["edit_html_artifact"](
            _ctx(),
            artifact_id,
            _content_hash(tools, artifact_id),
            old_string="答え",
            new_string="あ" * 300_000,
        )
    )

    assert result.startswith("変更していません")
    assert repo.get(artifact_id).current_checkpoint == 1


def test_書き方には_外から読み込まないことと結果の知らせ方が含まれる(
    repo: ArtifactRepository,
) -> None:
    guide = _tools(repo)["read_html_artifact_guide"]()

    assert "quri.report(" in guide
    assert "外から読み込まない" in guide


def test_画面に出すツールは_教材を書き換えるツールだけ(repo: ArtifactRepository) -> None:
    names = set(_tools(repo))

    assert set(VISIBLE_HTML_TOOLS) == names - {
        "read_html_artifact_guide",
        "list_html_artifacts",
        "read_html_artifact",
    }
