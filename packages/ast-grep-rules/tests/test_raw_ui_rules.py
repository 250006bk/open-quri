"""共通の部品を使わない UI のルールが、どのファイルを対象にするかのテスト"""

from pathlib import Path

import pytest

from quri_ast_grep_rules import ast_grep

JSX = "export const a = <button>送信</button>\n"
CREATED = 'document.createElement("button")\n'
HTML = "<button>送信</button>\n"
RESTYLED = "export const a = <Button className='h-11' />\n"
COLOR = "main { color: #141414; }\n"


def _rule_ids(workdir: Path, monkeypatch: pytest.MonkeyPatch, path: str, source: str) -> list[str]:
    monkeypatch.chdir(workdir)
    target = workdir / path
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(source)
    return [finding.rule_id for finding in ast_grep.scan([path])]


@pytest.mark.parametrize(
    ("path", "source", "rule_id"),
    [
        ("apps/learning-app/src/pages/HomePage.tsx", JSX, "tsx-raw-control"),
        ("apps/learning-app/src/pages/HomePage.tsx", CREATED, "tsx-created-control"),
        ("apps/learning-app/src/pages/HomePage.tsx", RESTYLED, "tsx-restyled-button"),
        ("apps/desktop/src/renderer/setup/setup.ts", CREATED, "ts-created-control"),
        ("apps/desktop/src/renderer/setup/setup.html", HTML, "html-raw-control"),
        ("apps/desktop/src/renderer/setup/style.css", COLOR, "css-raw-color"),
    ],
)
def test_画面のファイルを対象にする(tmp_path, monkeypatch, path, source, rule_id):
    assert _rule_ids(tmp_path, monkeypatch, path, source) == [rule_id]


@pytest.mark.parametrize(
    ("path", "source"),
    [
        ("packages/ui/src/components/button.tsx", JSX),
        ("apps/learning-app/src/components/ui/button.tsx", JSX),
        ("apps/learning-app/src/pages/HomePage.test.tsx", JSX),
        ("apps/learning-app/src/pages/HomePage.test.tsx", CREATED),
        ("packages/ui/src/components/pagination.tsx", RESTYLED),
        ("apps/learning-app/src/components/ui/chat.tsx", RESTYLED),
        ("apps/learning-app/src/pages/HomePage.test.tsx", RESTYLED),
        ("apps/learning-app/src/stories/Button.stories.tsx", RESTYLED),
        ("apps/learning-app/src/stories/Button.stories.tsx", JSX),
        ("apps/desktop/src/main/main.test.ts", CREATED),
        ("apps/desktop/integration/pages/host.html", HTML),
        ("apps/learning-app/scripts/fixtures/chat-figure.html", HTML),
        ("apps/learning-app/src/index.css", COLOR),
        ("apps/learning-app/src/theme.css", COLOR),
    ],
)
def test_共通の部品とテストと色の定義は対象にしない(tmp_path, monkeypatch, path, source):
    assert _rule_ids(tmp_path, monkeypatch, path, source) == []


@pytest.mark.parametrize(
    ("path", "source"),
    [
        (
            "a.tsx",
            "export const a = (\n"
            "  <button // ast-grep-ignore: tsx-raw-control -- 一覧の行\n"
            '    type="button"\n'
            "  />\n"
            ")\n",
        ),
        (
            "a.tsx",
            "export const a = (\n"
            "  <Button\n"
            "    // ast-grep-ignore: tsx-restyled-button -- 指で押せる大きさにする\n"
            '    className="size-11"\n'
            "  />\n"
            ")\n",
        ),
        ("a.html", "<!-- ast-grep-ignore: html-raw-control -- 起動前の画面 -->\n" + HTML),
        ("a.css", "/* ast-grep-ignore: css-raw-color -- 起動前の画面 */\n" + COLOR),
    ],
)
def test_理由を付けた抑制コメントで個別に許す(tmp_path, monkeypatch, path, source):
    assert _rule_ids(tmp_path, monkeypatch, path, source) == []
