"""会話の AI が、その会話のプロジェクトを提案し、読み、変えるツールのテスト"""

import asyncio
import json
from collections.abc import Callable, Iterator
from contextlib import closing
from pathlib import Path
from typing import Any
from unittest.mock import ANY
from uuid import UUID

import pytest
from quri_chat_core.domain.value_objects.thread_id import ThreadId

from quri_desktop_backend.chat.dependencies import SINGLE_USER
from quri_desktop_backend.chat.sqlite_thread_repository import SqliteThreadRepository
from quri_desktop_backend.project.proposals import Proposal, ProposalRepository, Unaccepted
from quri_desktop_backend.project.repository import Project, ProjectContent, ProjectRepository
from quri_desktop_backend.project.tools import (
    MAX_DESCRIPTION_LENGTH,
    MAX_GOAL_LENGTH,
    MAX_TITLE_LENGTH,
    ProjectTools,
)
from quri_desktop_backend.storage.database import open_database

NewThread = Callable[[], ThreadId]
CreateProject = Callable[..., Project]

BACKGROUND = "## 学習の背景\n\n- 線形代数は履修済み"


@pytest.fixture
def repo(tmp_path: Path) -> Iterator[ProjectRepository]:
    with closing(open_database(tmp_path / "db.sqlite")) as conn:
        yield ProjectRepository(conn)


@pytest.fixture
def proposals(tmp_path: Path) -> Iterator[ProposalRepository]:
    with closing(open_database(tmp_path / "db.sqlite")) as conn:
        yield ProposalRepository(conn)


@pytest.fixture
def new_thread(tmp_path: Path) -> Iterator[NewThread]:
    with closing(open_database(tmp_path / "db.sqlite")) as conn:
        threads = SqliteThreadRepository(conn)
        yield lambda: asyncio.run(threads.create_thread(SINGLE_USER, "会話")).id


@pytest.fixture
def tools(
    repo: ProjectRepository, proposals: ProposalRepository, new_thread: NewThread
) -> ProjectTools:
    return ProjectTools(repo=repo, proposals=proposals, thread_id=new_thread())


@pytest.fixture
def create_project(
    tools: ProjectTools, repo: ProjectRepository, proposals: ProposalRepository
) -> CreateProject:
    """tools の会話で提案し、学ぶ人が受け入れる"""

    def create(title: str, goal: str | None = None, description: str | None = None) -> Project:
        proposed = json.loads(tools.propose_project(title, goal, description))
        content = ProjectContent(title=title, goal=goal, description=description)
        proposals.accept(UUID(proposed["proposal_id"]), content)
        return repo.list_projects()[0]

    return create


def _revision(tools: ProjectTools) -> str:
    return json.loads(tools.read_project())["description_revision"]


def _refused(result: str, reason: str) -> None:
    body: dict[str, Any] = json.loads(result)
    assert (body["status"], body["reason"]) == ("refused", reason)
    assert body["message"].startswith("変更していません: ")


def test_提案しただけでは_プロジェクトを作らない(
    tools: ProjectTools, repo: ProjectRepository, proposals: ProposalRepository
) -> None:
    proposed = json.loads(tools.propose_project(" 短歌の生成\n", "短歌を 10 首作る", BACKGROUND))

    proposal_id = UUID(proposed["proposal_id"])
    assert proposed == {
        "status": "proposed",
        "proposal_id": str(proposal_id),
        "title": "短歌の生成",
        "goal": "短歌を 10 首作る",
        "description": BACKGROUND,
    }
    assert proposals.get(proposal_id) == Proposal(
        id=proposal_id,
        content=ProjectContent(title="短歌の生成", goal="短歌を 10 首作る", description=BACKGROUND),
        state=Unaccepted("open"),
    )
    assert repo.list_projects() == ()


def test_提案を受け入れると_同じ会話でプロジェクトを読める(
    tools: ProjectTools, create_project: CreateProject
) -> None:
    create_project("短歌の生成", "短歌を 10 首作る", BACKGROUND)

    assert json.loads(tools.read_project()) == {
        "status": "found",
        "title": "短歌の生成",
        "goal": "短歌を 10 首作る",
        "description": BACKGROUND,
        "description_revision": ANY,
    }


@pytest.mark.parametrize("empty", [None, "  "])
def test_ゴールと説明がなくても_タイトルだけで提案できる(
    tools: ProjectTools, empty: str | None
) -> None:
    proposed = json.loads(tools.propose_project("短歌の生成", empty, empty))

    assert (proposed["status"], proposed["goal"], proposed["description"]) == (
        "proposed",
        None,
        None,
    )


def test_改行を含むタイトルは_一行にする(
    tools: ProjectTools, create_project: CreateProject
) -> None:
    """カードの入力欄は改行を取り除いて見せるので、残すと、見えているタイトルと違うタイトルで作られる"""
    proposed = json.loads(tools.propose_project("短歌の\n\n 生成\r\n入門"))
    assert proposed["title"] == "短歌の 生成 入門"

    create_project("短歌の生成")
    updated = json.loads(tools.update_project(title="俳句の\n生成"))
    assert updated["title"] == "俳句の 生成"


def test_プロジェクトのない会話では_見送った提案を読める(
    tools: ProjectTools, proposals: ProposalRepository
) -> None:
    assert json.loads(tools.read_project()) == {"status": "no_project", "proposal": None}

    proposed = json.loads(tools.propose_project("短歌の生成"))
    proposals.dismiss(UUID(proposed["proposal_id"]))

    assert json.loads(tools.read_project())["proposal"] == {
        "status": "dismissed",
        "title": "短歌の生成",
        "goal": None,
        "description": None,
    }


def test_見送った会話では_後から出た提案が残っていても_もう提案できない(
    tools: ProjectTools, proposals: ProposalRepository
) -> None:
    first = json.loads(tools.propose_project("短歌の生成"))
    tools.propose_project("短歌の分類")
    proposals.dismiss(UUID(first["proposal_id"]))

    _refused(tools.propose_project("俳句の生成"), "dismissed")
    assert json.loads(tools.read_project())["proposal"]["status"] == "dismissed"


def test_見送っても_ほかの会話では提案できる(
    tools: ProjectTools,
    repo: ProjectRepository,
    proposals: ProposalRepository,
    new_thread: NewThread,
) -> None:
    proposed = json.loads(tools.propose_project("短歌の生成"))
    proposals.dismiss(UUID(proposed["proposal_id"]))
    other = ProjectTools(repo=repo, proposals=proposals, thread_id=new_thread())

    assert json.loads(other.propose_project("短歌の生成"))["status"] == "proposed"


def test_ほかの会話のプロジェクトや提案は_読めず変えられない(
    tools: ProjectTools,
    create_project: CreateProject,
    repo: ProjectRepository,
    proposals: ProposalRepository,
    new_thread: NewThread,
) -> None:
    create_project("短歌の生成")
    other = ProjectTools(repo=repo, proposals=proposals, thread_id=new_thread())

    assert json.loads(other.read_project()) == {"status": "no_project", "proposal": None}
    _refused(other.update_project("鳥の鳴き声の分類", None), "no_project")
    assert json.loads(tools.read_project())["title"] == "短歌の生成"


def test_プロジェクトのある会話では_提案を断る(
    tools: ProjectTools, create_project: CreateProject
) -> None:
    create_project("短歌の生成")

    _refused(tools.propose_project("鳥の鳴き声の分類"), "already_in_project")


@pytest.mark.parametrize(
    "changes",
    [
        {"title": "俳句の生成"},
        {"goal": "短歌を 1 首作る"},
        {"description": BACKGROUND + "\n- 期限は 1 か月"},
        {"title": "俳句の生成", "goal": "俳句を作る"},
    ],
)
def test_渡した項目だけを変える(
    tools: ProjectTools,
    create_project: CreateProject,
    repo: ProjectRepository,
    changes: dict[str, str],
) -> None:
    created = create_project("短歌の生成", "短歌を 10 首作る", BACKGROUND)

    updated = json.loads(tools.update_project(**changes, description_revision=_revision(tools)))

    expected = {
        "title": "短歌の生成",
        "goal": "短歌を 10 首作る",
        "description": BACKGROUND,
        **changes,
    }
    assert updated == {
        "status": "saved",
        "project_id": str(created.id),
        **expected,
        "description_revision": _revision(tools),
    }
    assert [project.content for project in repo.list_projects()] == [ProjectContent(**expected)]


@pytest.mark.parametrize("field", ["goal", "description"])
def test_ゴールや説明を空にすると_ないものにする(
    tools: ProjectTools, create_project: CreateProject, field: str
) -> None:
    create_project("短歌の生成", "短歌を 10 首作る", BACKGROUND)

    tools.update_project(**{field: " "}, description_revision=_revision(tools))

    assert json.loads(tools.read_project())[field] is None


def test_別の会話でゴールだけを変えても_先に変えたタイトルが残る(
    tools: ProjectTools,
    create_project: CreateProject,
    repo: ProjectRepository,
    proposals: ProposalRepository,
) -> None:
    project = create_project("短歌の生成", "1 首作る")
    thread_id = repo.create_thread(project.id, "別の会話")
    assert thread_id is not None
    other = ProjectTools(repo=repo, proposals=proposals, thread_id=thread_id)
    other.read_project()

    tools.update_project(title="俳句の生成")
    other.update_project(goal="10 句作る")

    assert json.loads(tools.read_project()) == {
        "status": "found",
        "title": "俳句の生成",
        "goal": "10 句作る",
        "description": None,
        "description_revision": ANY,
    }


def test_別の会話が先に説明を変えていたら断り_読み直せば変えられる(
    tools: ProjectTools,
    create_project: CreateProject,
    repo: ProjectRepository,
    proposals: ProposalRepository,
) -> None:
    project = create_project("短歌の生成", None, BACKGROUND)
    thread_id = repo.create_thread(project.id, "別の会話")
    assert thread_id is not None
    other = ProjectTools(repo=repo, proposals=proposals, thread_id=thread_id)
    read_by_both = _revision(tools)
    first = BACKGROUND + "\n- Python のみ"
    tools.update_project(description=first, description_revision=read_by_both)

    stale = other.update_project(
        goal="10 首作る",
        description=BACKGROUND + "\n- 週 2 時間",
        description_revision=read_by_both,
    )

    _refused(stale, "stale_description")
    current = json.loads(other.read_project())
    assert (current["goal"], current["description"]) == (None, first)
    second = first + "\n- 週 2 時間"
    other.update_project(description=second, description_revision=current["description_revision"])
    assert json.loads(tools.read_project())["description"] == second


def test_変えた結果の_description_revision_で_続けて説明を変えられる(
    tools: ProjectTools, create_project: CreateProject
) -> None:
    create_project("短歌の生成")
    saved = json.loads(
        tools.update_project(description="1 回目", description_revision=_revision(tools))
    )

    tools.update_project(description="2 回目", description_revision=saved["description_revision"])

    assert json.loads(tools.read_project())["description"] == "2 回目"


@pytest.mark.parametrize("description", [None, BACKGROUND])
def test_読まずに説明を変えようとしたら断る(
    tools: ProjectTools, create_project: CreateProject, description: str | None
) -> None:
    create_project("短歌の生成", None, description)

    _refused(tools.update_project(description="書き換え"), "stale_description")
    assert json.loads(tools.read_project())["description"] == description


def test_変えるものがなければ断る(tools: ProjectTools, create_project: CreateProject) -> None:
    create_project("短歌の生成")

    _refused(tools.update_project(), "nothing_to_change")


@pytest.mark.parametrize(
    ("content", "reason"),
    [
        ({"title": " \n", "goal": "短歌を 10 首作る"}, "empty_title"),
        ({"title": "あ" * (MAX_TITLE_LENGTH + 1)}, "too_long"),
        ({"title": "短歌", "goal": "あ" * (MAX_GOAL_LENGTH + 1)}, "too_long"),
        ({"title": "短歌", "description": "あ" * (MAX_DESCRIPTION_LENGTH + 1)}, "too_long"),
    ],
)
def test_空のタイトルや長すぎる文は断り_何も変えない(
    tools: ProjectTools, create_project: CreateProject, content: dict[str, str], reason: str
) -> None:
    _refused(tools.propose_project(**content), reason)
    assert json.loads(tools.read_project())["proposal"] is None

    create_project("鳥の鳴き声の分類")
    _refused(tools.update_project(**content), reason)
    assert json.loads(tools.read_project())["title"] == "鳥の鳴き声の分類"


def test_上限ちょうどの長さは提案できる(tools: ProjectTools) -> None:
    result = tools.propose_project(
        "あ" * MAX_TITLE_LENGTH, "い" * MAX_GOAL_LENGTH, "う" * MAX_DESCRIPTION_LENGTH
    )

    assert json.loads(result)["status"] == "proposed"
