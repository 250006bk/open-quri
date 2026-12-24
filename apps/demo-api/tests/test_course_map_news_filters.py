"""コースマップニュースの除外設定テスト"""

import importlib.util
import json
import sys
from pathlib import Path
from types import SimpleNamespace

import pytest

SCRIPT_PATH = Path(__file__).parents[1] / "scripts" / "course-map" / "fetch_news.py"
SPEC = importlib.util.spec_from_file_location("course_map_fetch_news", SCRIPT_PATH)
assert SPEC is not None
assert SPEC.loader is not None
fetch_news = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = fetch_news
SPEC.loader.exec_module(fetch_news)


def write_filters(path: Path, payload: object) -> None:
    path.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")


def test_有効な除外設定を読み込む(tmp_path: Path) -> None:
    path = tmp_path / "news_filters.json"
    write_filters(
        path,
        {"excluded_sources": ["Zenn (AI)"], "excluded_keywords": ["広告", "スポンサー"]},
    )

    filters = fetch_news.load_news_filters(path)

    assert filters.excluded_sources == frozenset({"zenn (ai)"})
    assert filters.excluded_keywords == ("広告", "スポンサー")


@pytest.mark.parametrize(
    ("payload", "message"),
    [
        ([], "JSON object"),
        ({"excluded_sources": "Zenn", "excluded_keywords": []}, "excluded_sources"),
        ({"excluded_sources": [], "excluded_keywords": [" "]}, "excluded_keywords"),
        (
            {"excluded_sources": [], "excluded_keywords": [], "unexpected": True},
            "unexpected",
        ),
    ],
)
def test_不正な除外設定を理由付きで拒否する(tmp_path: Path, payload: object, message: str) -> None:
    path = tmp_path / "news_filters.json"
    write_filters(path, payload)

    with pytest.raises(ValueError, match=message):
        fetch_news.load_news_filters(path)


def test_除外設定のJSON構文エラーを理由付きで拒否する(tmp_path: Path) -> None:
    path = tmp_path / "news_filters.json"
    path.write_text("{invalid", encoding="utf-8")

    with pytest.raises(ValueError, match="JSON"):
        fetch_news.load_news_filters(path)


def test_キーワード除外は大文字小文字を区別せずタイトルと概要を照合する(
    tmp_path: Path,
) -> None:
    path = tmp_path / "news_filters.json"
    write_filters(path, {"excluded_sources": [], "excluded_keywords": ["AWS"]})
    filters = fetch_news.load_news_filters(path)

    assert fetch_news.matching_excluded_keyword("AWSの発表", "概要", filters) == "aws"
    assert fetch_news.matching_excluded_keyword("記事タイトル", "awsの発表", filters) == "aws"
    assert fetch_news.matching_excluded_keyword("関係のない記事", "概要", filters) is None


def test_除外情報源はRSS取得前にスキップする(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    filters_path = tmp_path / "news_filters.json"
    write_filters(filters_path, {"excluded_sources": ["zenn (ai)"], "excluded_keywords": []})
    monkeypatch.setattr(fetch_news, "NEWS_FILTERS_PATH", filters_path)
    monkeypatch.setattr(
        fetch_news, "RSS_FEEDS", [{"name": "Zenn (AI)", "url": "https://example.test"}]
    )
    monkeypatch.setattr(
        fetch_news.feedparser,
        "parse",
        lambda _url: pytest.fail("除外された情報源のRSSを取得してはいけない"),
    )
    monkeypatch.setattr(
        fetch_news,
        "load_dotenv",
        lambda: pytest.fail("dry-runで.envを読み込んではいけない"),
    )
    monkeypatch.setattr(fetch_news, "DRY_RUN_OUTPUT_PATH", tmp_path / "dry-run.json")

    assert fetch_news.main(["--dry-run"]) == 0
    assert "情報源を除外" in capsys.readouterr().out


def test_除外キーワードは解析前にスキップする(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    filters_path = tmp_path / "news_filters.json"
    write_filters(filters_path, {"excluded_sources": [], "excluded_keywords": ["広告"]})
    monkeypatch.setattr(fetch_news, "NEWS_FILTERS_PATH", filters_path)
    monkeypatch.setattr(
        fetch_news, "RSS_FEEDS", [{"name": "Zenn (AI)", "url": "https://example.test"}]
    )
    monkeypatch.setattr(
        fetch_news.feedparser,
        "parse",
        lambda _url: SimpleNamespace(
            entries=[
                {
                    "title": "これは広告記事",
                    "link": "https://example.test/article",
                    "published": "2026-12-24",
                    "summary": "概要",
                }
            ]
        ),
    )
    monkeypatch.setattr(
        fetch_news,
        "analyze_article_mock",
        lambda *_args: pytest.fail("除外された記事を解析してはいけない"),
    )
    output_path = tmp_path / "dry-run.json"
    monkeypatch.setattr(fetch_news, "DRY_RUN_OUTPUT_PATH", output_path)

    assert fetch_news.main(["--dry-run"]) == 0
    assert json.loads(output_path.read_text(encoding="utf-8"))["items"] == []
    assert "キーワードを除外" in capsys.readouterr().out


def test_設定ファイルが不正なら明示的に失敗し出力しない(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    filters_path = tmp_path / "news_filters.json"
    filters_path.write_text("{invalid", encoding="utf-8")
    output_path = tmp_path / "dry-run.json"
    monkeypatch.setattr(fetch_news, "NEWS_FILTERS_PATH", filters_path)
    monkeypatch.setattr(fetch_news, "DRY_RUN_OUTPUT_PATH", output_path)
    monkeypatch.delenv("GITHUB_ACTIONS", raising=False)

    assert fetch_news.main(["--dry-run"]) == 1
    assert "ニュース除外設定" in capsys.readouterr().err
    assert not output_path.exists()


def test_GitHub_Actionsでは設定エラーを注釈付きで出力する(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    filters_path = tmp_path / "news_filters.json"
    filters_path.write_text("{invalid", encoding="utf-8")
    monkeypatch.setattr(fetch_news, "NEWS_FILTERS_PATH", filters_path)
    monkeypatch.setenv("GITHUB_ACTIONS", "true")

    assert fetch_news.main(["--dry-run"]) == 1
    assert "::error title=ニュース除外設定::" in capsys.readouterr().out
