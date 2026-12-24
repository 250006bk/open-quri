# 261128

# ニュースの精度検証用スクリプトと評価セット
# (1/2) "eval_dataset.json" (評価セットのサンプル)
# (2/2) "evaluate_news.py" (自動採点スクリプト)

# 精度検証の進め方（3ステップ）:
# 1. 評価セット（"eval_dataset.json"）を作る（20〜30件）
#   - `fetch_news.py --dry-run` で集めた記事のタイトル・概要を20〜30件コピーし、あなた自身が「正解の領域（`expected_node_ids`）」と「正解のカテゴリ（`expected_category`）」を手動で記入します。
# 2. プロンプト改善前（ベースライン）と改善後で精度を測る
#   - パターンA（改善前）：プロンプトに「ノード名と講義テーマ名だけ」を渡して判定させる。
#   - パターンB（改善後）：プロンプトに「付録のキーワード一覧（MCP Server, QLoRA, DSPy等）まで詳しく」渡して判定させる。
#   - この2パターンを同じ "eval_dataset.json" に流し込み、正答率のビフォー・アフター（例：68% → 92%に向上！）を数値で出します。これだけで説明資料の説得力が跳ね上がります。

# "fetch_news.py" と同じフォルダに置いて実行するだけで、Amazon Bedrock（Nova Lite）の判定結果とあなたの正解ラベルを突き合わせ、「カテゴリ分類の正答率」と「マップ領域（ノードID）の適合率」を自動計算してレポート出力してくれます。

# - PJT01の必須要件（M-4：「実装した改善の効果を自ら確かめ、その結果を示すこと」）および
# - PJT03の品質目標（4章：「数十件の記事に自分で正解（関連する回・領域）を付けた評価セットでの一致率・適合率」）
# を満たすための仕組み

import json
import os
import re

import boto3
from dotenv import load_dotenv

load_dotenv()

bedrock = boto3.client(
    service_name="bedrock-runtime",
    region_name=os.getenv("AWS_DEFAULT_REGION", "us-east-1"),
)
MODEL_ID = "amazon.nova-lite-v1:0"  # 261222 採用： cat 21/24 (87.5%), node 23/24 (95.8%) w/ `261222_lite_eval_report.json`
# MODEL_ID = "amazon.nova-micro-v1:0"  # 261222 却下： cat,node 19/24 (79.2%) w/ `261222_micro_eval_report.json`

# ※ここを「改善前プロンプト」と「改善後プロンプト」で切り替えて比較実験できます
EVAL_SYSTEM_PROMPT = """
あなたは東京大学松尾・岩澤研究室「AIエンジニアリング実践講座」の学習支援AIです。
与えられたニュース記事（タイトルと概要）を分析し、JSON形式のみで出力してください。

【講座の全体マップノード一覧】
- "human": 人間・開発者・組織・ガバナンス（第1回: AIコーディング・AGENTS.md・Git, 第11回: 現場知見・導入勘所, 第12回: 法規制・ガバナンス）
- "external-agents": 外部AIエージェント・A2A連携（第6回: A2A）
- "llm-core": 基盤モデル・LLM・推論最適化（第2回: 事前学習・ポストトレーニング・推論時計算・QLoRA, 第10回: キャッシュ・ルーティング・ストリーミング）
- "harness": ハーネス・実行制御・RAG・MCP・インフラ（第3回: エージェントループ・メモリ・構造化出力, 第5回: RAG, 第6回: MCP Server・ツール接続, 第7回: サーバーレス・コンテナ・IaC・コスト試算）
- "evaluation-ops": 評価セット・改善サイクル・MLOps（第4回: 評価メトリクス・評価セット, 第8回: 実験管理・LLM監視・評価CI, 第9回: エラー分析・Few-shot・DSPy・合成データ）
- "security-crosscutting": 横断テーマ：セキュリティ・プライバシー（第12回: OWASP Top 10, プロンプトインジェクション, 安全性）

【出力JSONスキーマ】
{
  "category_tag": "理論・技術系" または "実務・ビジネス事例系",
  "target_node_ids": ["harness"]
}
"""


def predict(title: str, summary: str) -> dict | None:
    user_msg = f"タイトル: {title}\n概要: {summary}"
    try:
        res = bedrock.converse(
            modelId=MODEL_ID,
            messages=[{"role": "user", "content": [{"text": user_msg}]}],
            system=[{"text": EVAL_SYSTEM_PROMPT}],
            inferenceConfig={"temperature": 0.0, "maxTokens": 300},
        )
        text = res["output"]["message"]["content"][0]["text"].strip()
        text = re.sub(r"^```json\s*|\s*```$", "", text)
        # return json.loads(text)
        parsed = json.loads(text)
        while isinstance(parsed, list) and len(parsed) > 0:
            parsed = parsed[0]
        return parsed if isinstance(parsed, dict) else None
    except Exception as e:
        print(f"Error: {e}")
        return None


def main():
    with open("eval_dataset.json", encoding="utf-8") as f:
        dataset = json.load(f)

    total = len(dataset)
    cat_correct = 0
    node_hit = 0
    results_log = []

    print(f"=== 評価開始（全 {total} 件 / モデル: {MODEL_ID}）===\n")

    for item in dataset:
        pred = predict(item["title"], item["summary"])
        if not pred:
            continue

        # 1. カテゴリの完全一致判定
        is_cat_ok = pred.get("category_tag") == item["expected_category"]
        if is_cat_ok:
            cat_correct += 1

        # 2. ノードIDの適合判定（正解ノードの少なくとも1つを当てていればヒットとみなす）
        pred_nodes = set(pred.get("target_node_ids", []))
        exp_nodes = set(item["expected_node_ids"])
        is_node_ok = len(pred_nodes & exp_nodes) > 0
        if is_node_ok:
            node_hit += 1

        status = "OK" if (is_cat_ok and is_node_ok) else "NG"
        print(f"[{status}] {item['id']}: {item['title'][:28]}...")
        print(f"     正解: {item['expected_category']} / {list(exp_nodes)}")
        print(f"     予測: {pred.get('category_tag')} / {list(pred_nodes)}\n")

        results_log.append(
            {
                "id": item["id"],
                "expected_nodes": list(exp_nodes),
                "predicted_nodes": list(pred_nodes),
                "is_cat_ok": is_cat_ok,
                "is_node_ok": is_node_ok,
            }
        )

    print("=========================================")
    print(f"カテゴリ分類 一致率 : {cat_correct}/{total} ({cat_correct / total * 100:.1f}%)")
    print(f"マップ領域 ヒット率   : {node_hit}/{total} ({node_hit / total * 100:.1f}%)")
    print("=========================================")

    with open("eval_report.json", "w", encoding="utf-8") as f:
        json.dump(results_log, f, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    main()
