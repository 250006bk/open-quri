# 261126

# 事前準備（ターミナルで実行）
# bash
# pip install feedparser boto3 python-dotenv

# 1) AWSなしでRSS取得＆HTML除去のみテスト
# bash
# python fetch_news.py --dry-run
# AWSには一切接続せず、各RSSサイトから実際に記事を取得してHTMLタグを除去し、仮のダミー構造を付与して
# fetch_news.pyと同じフォルダのdry_run_newsData.jsonに保存します。これで「各サイトのRSS URLが生きているか」
# 「文字化けやHTMLゴミが残っていないか」を今すぐ検証できます。

# 2) 11/30以降（AWS環境配布後・本番実行）
# bash
# python fetch_news.py
# 引数なしで実行すると、そのまま Amazon Bedrock（Nova Lite）を呼び出して本番用の要約・分類を行います。

# ※analyze_article_mock と SYSTEM_PROMPT 内の related_lectures の配列は、お手元で [6] などの数値を入れてお使いください

import argparse
import json
import os
import re
import sys
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import boto3
import feedparser
from dotenv import load_dotenv

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = Path(__file__).resolve().parents[4]
PRODUCTION_OUTPUT_PATH = (
    REPO_ROOT / "apps" / "learning-app" / "src" / "features" / "course-map" / "newsData.json"
)
DRY_RUN_OUTPUT_PATH = SCRIPT_DIR / "dry_run_newsData.json"
NEWS_FILTERS_PATH = SCRIPT_DIR / "news_filters.json"


@dataclass(frozen=True)
class NewsFilters:
    excluded_sources: frozenset[str]
    excluded_keywords: tuple[str, ...]


def load_news_filters(path: Path | None = None) -> NewsFilters:
    """除外設定を読み込み、形式不正や未知のキーを拒否する"""
    path = path or NEWS_FILTERS_PATH
    try:
        payload = json.loads(path.read_text(encoding="utf-8"))
    except OSError as error:
        raise ValueError(f"{path}: 読み込めません: {error}") from error
    except (UnicodeDecodeError, json.JSONDecodeError) as error:
        raise ValueError(f"{path}: JSONを読み込めません: {error}") from error

    if not isinstance(payload, dict):
        raise ValueError(f"{path}: JSON objectである必要があります")

    required_keys = {"excluded_sources", "excluded_keywords"}
    missing_keys = required_keys - payload.keys()
    unknown_keys = payload.keys() - required_keys
    if missing_keys or unknown_keys:
        details = []
        if missing_keys:
            details.append(f"必須キー不足: {', '.join(sorted(missing_keys))}")
        if unknown_keys:
            details.append(f"未知のキー: {', '.join(sorted(unknown_keys))}")
        raise ValueError(f"{path}: {'; '.join(details)}")

    values: dict[str, tuple[str, ...]] = {}
    for key in ("excluded_sources", "excluded_keywords"):
        value = payload[key]
        if not isinstance(value, list):
            raise ValueError(f"{path}: {key}は文字列の配列である必要があります")
        if any(not isinstance(item, str) or not item.strip() for item in value):
            raise ValueError(f"{path}: {key}に空でない文字列以外が含まれています")
        values[key] = tuple(dict.fromkeys(item.strip() for item in value))

    return NewsFilters(
        excluded_sources=frozenset(item.casefold() for item in values["excluded_sources"]),
        excluded_keywords=tuple(item.casefold() for item in values["excluded_keywords"]),
    )


def matching_excluded_keyword(title: str, summary: str, filters: NewsFilters) -> str | None:
    """記事タイトルまたは概要に一致する除外キーワードを返す"""
    searchable_text = f"{title}\n{summary}".casefold()
    return next(
        (keyword for keyword in filters.excluded_keywords if keyword in searchable_text), None
    )


# 1. 取得対象の無料RSSフィード一覧
RSS_FEEDS = [
    {"name": "Zenn (AI)", "url": "https://zenn.dev/feed"},
    {"name": "ITmedia AI+", "url": "https://rss.itmedia.co.jp/rss/2.0/aiplus.xml"},
]


MAX_ITEMS_PER_FEED = 4
MODEL_ID = "amazon.nova-lite-v1:0"  # 261226, 261222 採用： w/ `261222_lite_newsData.json`
ANALYZE_TEMPERATURE = 0.2
ANALYZE_MAX_TOKENS = 800

SYSTEM_PROMPT = """
あなたは東京大学松尾・岩澤研究室「AIエンジニアリング実践講座」の学習支援AIです。
ニュース記事を分析し、以下のJSON形式のみで出力してください（Markdownのコードブロック禁止）。

【講座のマップ】
形式は「"target_node_ids": 大分類（第"related_lectures"回: "matched_keywords"）」
- "human": 人間・開発者・ユーザー・ガバナンス（第1回: Skills Map・コーディングエージェント・AGENTS.md・Git, 第11回: ⽣産性向上の事例・導⼊の勘所・失敗パターン, 第12回: 法規制）
- "external-agents": 外部AIエージェント・A2A（第6回: ）
- "llm-core": 基盤モデル・LLM（第2回: 事前学習・ポストトレーニング・推論時計算・QLoRA, 第10回: キャッシング・ルーティング・ストリーミング）
- "harness": ハーネス・実行制御・インフラ（第3回: ループ・ツール・メモリ・構造化出⼒・停⽌条件, 第5回: 答えの出どころ・RAG・コンテキストの限界, 第6回: MCP Server・ツール接続, 第7回: サーバーレスとコンテナ・IaC・コスト試算）
- "evaluation-ops": 評価セット・改善サイクル・MLOps（第4回: 評価メトリクス・ベンチマークの限界・評価セット, 第8回: 実験管理・LLM監視・評価CI, 第9回: エラー分析・Few-shot・DSPy・合成データ）
- "security-crosscutting": 横断テーマ：セキュリティ・プライバシー（第12回: OWASP Top 10・プロンプトインジェクション）

【出力JSONスキーマ】
{
  "is_relevant": true or false（当講座と関連するニュースはtrue/関連なければfalse）,
  "category_tag": "理論・技術系" or "実務・ビジネス事例系",
  "target_node_ids": ["harness", "security-crosscutting"]（記事と関連する"target_node_ids"）,
  "related_lectures":[6, 12]（記事と関連する"target_node_ids"に含まれる第"related_lectures"回）,
  "matched_keywords": ["MCP Server", "ツール接続", "法規制"]（70%以上の自信で記事と関連する【講座マップ】内の"matched_keywords"を完全一致で抽出）,
  "japanese_summary": "**150文字以内**の日本語で記事を要約",
  "learning_point": "当講座の受講生がこのニュースから学ぶべき実務的・技術的な着眼点（1〜2文）",
  "quri_prompt_suggestion": "japanese_summaryとmatched_keywordsの知識ギャップを埋める、記事を読めないRAGチャットシステムへの質問文（「この記事」等の指示語は禁止、具体的な技術名を含むこと）"
}
"""


def clean_html(raw_html: str) -> str:
    """RSS概要に含まれるHTMLタグや余分な空白を除去"""
    no_tags = re.sub(r"<[^>]+>", "", raw_html)
    normalized = re.sub(r"\s+", " ", no_tags).strip()
    return normalized[:800]


def analyze_article_mock(title: str, summary: str) -> dict:
    """AWSを使わないテスト用（--dry-run）のダミー解析処理"""
    return {
        "is_relevant": True,
        "category_tag": "理論・技術系（テスト）",
        "target_node_ids": ["harness"],
        "related_lectures": [0],
        "matched_keywords": ["テストキーワード"],
        "japanese_summary": f"【Dry-Run要約】{summary[:120]}...",
        "learning_point": "※これはAWS未接続時のRSS取得・HTML除去テスト用のダミー解説です。",
        "quri_prompt_suggestion": f"「{title[:30]}...」の技術は、講義のどの部分と深く関係していますか？",
    }


def analyze_article_with_bedrock(
    bedrock_client, title: str, summary: str, published: str
) -> dict | None:
    """Amazon Bedrock (Nova Lite) で記事を分類・要約する本番処理"""
    user_message = f"""
タイトル: {title}
公開日: {published}
概要: {summary}
"""
    try:
        response = bedrock_client.converse(
            modelId=MODEL_ID,
            messages=[
                {"role": "user", "content": [{"text": user_message}]},
                {"role": "assistant", "content": [{"text": "{"}]},  # 261225 prefill vice 正規化
            ],
            system=[{"text": SYSTEM_PROMPT}],
            inferenceConfig={
                "temperature": ANALYZE_TEMPERATURE,
                "maxTokens": ANALYZE_MAX_TOKENS,
            },
        )
        # output_text = response["output"]["message"]["content"][0]["text"].strip()
        output_text = "{" + response["output"]["message"]["content"][0]["text"].strip()
        # output_text = re.sub(r"^```json\\s*|\\s*```$", "", output_text)
        parsed = json.loads(output_text)
        while isinstance(parsed, list) and len(parsed) > 0:
            parsed = parsed[0]
        return parsed if isinstance(parsed, dict) else None
    except Exception as e:
        print(f"  [Error] Bedrock解析失敗 ({title[:20]}...): {e}")
        return None


def normalize_category_tag(raw_tag: str) -> str | None:
    """正規の2択に補完し、どちらにも当てはまらなければ None を返す"""
    if not isinstance(raw_tag, str):
        return None
    clean = raw_tag.strip()
    if any(k in clean for k in ("理論", "技術")):
        return "理論・技術系"
    if any(k in clean for k in ("実務", "ビジネス", "事例")):
        return "実務・ビジネス事例系"
    return None


ALLOWED_MATCHED_KEYWORDS = frozenset(
    {
        "テストキーワード",
        "AGENTS.md",
        "DSPy",
        "Few-shot",
        "Git",
        "IaC",
        "LLM監視",
        "MCP Server",
        "OWASP Top 10",
        "QLoRA",
        "RAG",
        "Skills Map",
        "エラー分析",
        "キャッシング",
        "コーディングエージェント",
        "コスト試算",
        "コンテキストの限界",
        "サーバーレスとコンテナ",
        "ストリーミング",
        "ツール",
        "ツール接続",
        "プロンプトインジェクション",
        "ベンチマークの限界",
        "ポストトレーニング",
        "メモリ",
        "ルーティング",
        "ループ",
        "構造化出⼒",
        "構造化出力",
        "合成データ",
        "事前学習",
        "失敗パターン",
        "実験管理",
        "推論時計算",
        "停⽌条件",
        "停止条件",
        "答えの出どころ",
        "導⼊の勘所",
        "評価CI",
        "評価セット",
        "評価メトリクス",
        "法規制",
        "⽣産性向上の事例",
    }
)


def normalize_matched_keywords(raw_keywords: list) -> list[str]:
    """LLMが 'A・B' のように結合して出力したキーワードも分割・正規化する"""
    if not isinstance(raw_keywords, list):
        return []
    normalized = []
    for item in raw_keywords:
        if not isinstance(item, str):
            continue
        # '・' や '、' や '/' で分割して個別に照合する
        parts = re.split(r"[・、/,]", item)
        for part in parts:
            clean = part.strip()
            if clean in ALLOWED_MATCHED_KEYWORDS and clean not in normalized:
                normalized.append(clean)
    return normalized


JUDGE_SYSTEM_PROMPT = """
あなたはAIエンジニアリング講座のニュース品質審査官です。
ニュース記事と「解析JSON」を照合し、以下の基準を全て満たすか厳格に判定してください。
以下のJSON形式のみで出力してください（Markdownのコードブロック禁止）。

【審査基準】
1. summary_faithfulness: "japanese_summary"に、記事に無い事実・数値・誇張があればfalse
2. learning_point_faithfulness: "learning_point"に記事の文脈からの逸脱があればfalse
3. prompt_suggestion_faithfulness: "quri_prompt_suggestion"に記事の文脈からの逸脱があればfalse
4. category_validity: "category_tag"が記事の性質と合致していたらtrue
5. relevance_validity: "is_relevant"が記事の内容と論理的に一致していたらtrue
6. target_node_validity: "target_node_ids"が記事の内容と論理的に一致していたらtrue
7. lectures_validity: "related_lectures"が記事の内容と論理的に一致していたらtrue
8. keywords_validity: "matched_keywords"が記事の内容と論理的に一致していたらtrue

【出力JSONスキーマ】
{
  "summary_faithfulness": true or false,
  "learning_point_faithfulness": true or false,
  "prompt_suggestion_faithfulness": true or false,
  "category_validity": true or false,
  "relevance_validity": true or false,
  "target_node_validity": true or false,
  "lectures_validity": true or false,
  "keywords_validity": true or false,
  "reason": "falseの項目がある場合、その具体的な理由（全てtrueなら空文字）"
}
"""


def verify_news_quality_with_bedrock(
    bedrock_client, title: str, summary: str, analysis: dict
) -> tuple[bool, str]:
    """ルールベースとLLM-as-a-Judgeで生成結果の品質を検証する"""
    # ルールベースでのNGチェック（指示語の混入防止）
    prompt_text = analysis.get("quri_prompt_suggestion", "")
    forbidden_words = (
        "この記事", 
        "本記事", 
        "当記事", 
        "上記の記事", 
        "このニュース", 
        "本ニュース", 
        "当ニュース", 
        "上記のニュース",
    )
    if any(word in prompt_text for word in forbidden_words):
        return False, f"質問文に禁止された指示語が含まれています: {prompt_text}"

    user_message = f"""
【元記事情報】
タイトル: {title}
概要: {summary}

【解析JSON】
{json.dumps(analysis, ensure_ascii=False, indent=2)}
"""
    try:
        response = bedrock_client.converse(
            modelId=MODEL_ID,
            messages=[
                {"role": "user", "content": [{"text": user_message}]},
                {"role": "assistant", "content": [{"text": "{"}]},
            ],
            system=[{"text": JUDGE_SYSTEM_PROMPT}],
            inferenceConfig={"temperature": 0.0, "maxTokens": 150},
        )
        output_text = "{" + response["output"]["message"]["content"][0]["text"].strip()
        judge = json.loads(output_text)

        is_passed = all(
            bool(judge.get(k))
            for k in (
                "summary_faithfulness",
                "learning_point_faithfulness",
                "prompt_suggestion_faithfulness",
                "category_validity",
                "relevance_validity",
                "target_node_validity",
                "lectures_validity",
                "keywords_validity",
            )
        )
        return is_passed, str(judge.get("reason", ""))
    except Exception as e:
        return False, f"審査APIエラー: {e}"


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="AIE講座向けニュース収集・要約スクリプト")
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="AWS Bedrockを呼び出さず、RSS取得とHTML除去のテストのみ行う",
    )
    args = parser.parse_args(argv)

    try:
        filters = load_news_filters()
    except ValueError as error:
        message = f"ニュース除外設定が不正です: {error}"
        if os.getenv("GITHUB_ACTIONS") == "true":
            annotation = message.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")
            print(f"::error title=ニュース除外設定::{annotation}")
        else:
            print(f"エラー: {message}", file=sys.stderr)
        return 1

    bedrock_client = None
    if args.dry_run:
        print("=== [DRY-RUN モード] AWSに接続せずRSS取得・HTML除去のみテストします ===")
    else:
        print("=== [本番モード] Amazon Bedrock (Nova Lite) を使用して解析します ===")
        load_dotenv()
        bedrock_client = boto3.client(
            service_name="bedrock-runtime",
            region_name=os.getenv("AWS_DEFAULT_REGION", "us-east-1"),
        )

    collected_news = []
    excluded_source_count = 0
    excluded_article_count = 0

    for feed_info in RSS_FEEDS:
        if feed_info["name"].strip().casefold() in filters.excluded_sources:
            excluded_source_count += 1
            print(f"[除外] 情報源を除外: {feed_info['name']}")
            continue

        print(f"\n--- 取得中: {feed_info['name']} ---")
        feed = feedparser.parse(feed_info["url"])

        if not feed.entries:
            print(f"  [Warning] 記事が取得できませんでした（URL確認推奨）: {feed_info['url']}")
            continue

        for entry in feed.entries[:MAX_ITEMS_PER_FEED]:
            title = entry.get("title", "No Title")
            link = entry.get("link", "")
            published = entry.get("published", entry.get("updated", ""))
            raw_summary = entry.get("summary", entry.get("description", ""))
            summary = clean_html(raw_summary)

            excluded_keyword = matching_excluded_keyword(title, summary, filters)
            if excluded_keyword:
                excluded_article_count += 1
                print(f"  -> [除外] キーワードを除外: {excluded_keyword}")
                continue

            print(f"処理中: {title[:40]}...")

            if args.dry_run:
                analysis = analyze_article_mock(title, summary)
            else:
                analysis = None
                for attempt in range(2):  # 最大2回（初回＋リトライ1回）
                    candidate = analyze_article_with_bedrock(
                        bedrock_client, title, summary, published
                    )
                    if not candidate:
                        break

                    # 正規化を先に実行し、有効キーワードが0件なら無関係とみなす
                    candidate["matched_keywords"] = normalize_matched_keywords(
                        candidate.get("matched_keywords")
                    )
                    if not candidate.get("is_relevant") or len(candidate["matched_keywords"]) == 0:
                        candidate["is_relevant"] = False
                        analysis = candidate
                        break

                    candidate["category_tag"] = normalize_category_tag(
                        candidate.get("category_tag")
                    )
                    if candidate["category_tag"] is not None:
                        analysis = candidate
                        break

                    passed, reason = verify_news_quality_with_bedrock(
                        bedrock_client, title, summary, candidate
                    )
                    if passed:
                        analysis = candidate
                        break
                    print(f"  -> [品質ゲート不合格 (試行{attempt + 1}/2)] 理由: {reason}")

            if (
                analysis
                and analysis.get("is_relevant")
                and analysis.get("matched_keywords")
                and analysis.get("category_tag")
            ):
                news_item = {
                    "id": f"news_{len(collected_news) + 1:03d}",
                    "source": feed_info["name"],
                    "title": title,
                    "url": link,
                    "published": published,
                    **analysis,
                }
                collected_news.append(news_item)
                print(f"  -> OK! 抽出テキスト長: {len(summary)}文字")
            else:
                print("  -> スキップ（関連度低またはエラー）")

    output_payload = {
        "mode": "dry-run" if args.dry_run else "production",
        "generated_at": datetime.now().isoformat(),
        "total_count": len(collected_news),
        "items": collected_news,
    }
    output_path = DRY_RUN_OUTPUT_PATH if args.dry_run else PRODUCTION_OUTPUT_PATH
    with output_path.open("w", encoding="utf-8") as f:
        json.dump(output_payload, f, ensure_ascii=False, indent=2)

    print(f"\n完了! 合計 {len(collected_news)} 件を {output_path} に出しました。")
    print(f"除外: 情報源 {excluded_source_count} 件、記事 {excluded_article_count} 件")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
