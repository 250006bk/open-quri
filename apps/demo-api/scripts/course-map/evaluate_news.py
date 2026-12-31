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
import statistics

import boto3
from dotenv import load_dotenv

# 本番の fetch_news.py からプロンプトと正規化関数を直接インポート
from fetch_news import (
    ANALYZE_MAX_TOKENS,
    ANALYZE_TEMPERATURE,
    MODEL_ID,
    SYSTEM_PROMPT,
    normalize_category_tag,
    normalize_matched_keywords,
)

load_dotenv()

bedrock = boto3.client(
    service_name="bedrock-runtime",
    region_name=os.getenv("AWS_DEFAULT_REGION", "us-east-1"),
)

NUM_RUNS = 3
ALL_NODES = [
    "human",
    "external-agents",
    "llm-core",
    "harness",
    "evaluation-ops",
    "security-crosscutting",
]


def predict(title: str, summary: str) -> dict | None:
    user_msg = f"タイトル: {title}\n概要: {summary}"
    try:
        res = bedrock.converse(
            modelId=MODEL_ID,
            messages=[
                {"role": "user", "content": [{"text": user_msg}]},
                {"role": "assistant", "content": [{"text": "{"}]},
            ],
            system=[{"text": SYSTEM_PROMPT}],
            inferenceConfig={
                "temperature": ANALYZE_TEMPERATURE,
                "maxTokens": ANALYZE_MAX_TOKENS,
            },
        )
        text = "{" + res["output"]["message"]["content"][0]["text"].strip()
        parsed = json.loads(text)
        while isinstance(parsed, list) and len(parsed) > 0:
            parsed = parsed[0]
        return parsed if isinstance(parsed, dict) else None
    except Exception as e:
        print(f"Error: {e}")
        return None


def compute_f1(tp: int, fp: int, fn: int) -> tuple[float, float, float]:
    precision = tp / (tp + fp) if (tp + fp) > 0 else 0.0
    recall = tp / (tp + fn) if (tp + fn) > 0 else 0.0
    f1 = 2 * precision * recall / (precision + recall) if (precision + recall) > 0 else 0.0
    return precision, recall, f1


def run_single_evaluation(dataset: list[dict], run_idx: int) -> dict:
    total = len(dataset)
    cat_correct = 0
    cat_target_count = 0
    rel_correct = 0
    stats = {node: {"tp": 0, "fp": 0, "fn": 0} for node in ALL_NODES}
    details = []

    # --- 記事単位（Sample-based）の集計用変数 ---
    exact_match_count = 0
    relevant_total = 0
    at_least_one_match_count = 0
    sample_f1_list = []

    # --- キーワード評価用（expected_keywords が定義されている記事のみ対象） ---
    kw_tp, kw_fp, kw_fn = 0, 0, 0
    kw_eval_count = 0

    print(f"--- Run {run_idx}/{NUM_RUNS} 実行中 ---")
    for item in dataset:
        pred = predict(item["title"], item["summary"])
        if not pred:
            details.append({"id": item["id"], "title": item["title"], "status": "PARSE_ERROR"})
            continue

        # 本番と同じ正規化ロジックを適用
        raw_kw = pred.get("matched_keywords", [])
        norm_kw = normalize_matched_keywords(raw_kw)
        pred_rel = bool(pred.get("is_relevant")) and len(norm_kw) > 0

        exp_nodes = set(item["expected_node_ids"])
        exp_rel = len(exp_nodes) > 0
        pred_nodes = (set(pred.get("target_node_ids", [])) & set(ALL_NODES)) if pred_rel else set()

        is_rel_ok = exp_rel == pred_rel
        if is_rel_ok:
            rel_correct += 1

        # 関連ありの記事のみカテゴリ一致率を集計する
        raw_cat = pred.get("category_tag")
        norm_cat = normalize_category_tag(raw_cat)

        is_cat_ok = True
        if exp_rel:
            cat_target_count += 1
            is_cat_ok = (norm_cat is not None) and (norm_cat == item.get("expected_category"))
            if is_cat_ok:
                cat_correct += 1

        for node in ALL_NODES:
            if node in exp_nodes and node in pred_nodes:
                stats[node]["tp"] += 1
            elif node not in exp_nodes and node in pred_nodes:
                stats[node]["fp"] += 1
            elif node in exp_nodes and node not in pred_nodes:
                stats[node]["fn"] += 1

        # 記事単位（Sample-based）のスコア計算
        if exp_nodes == pred_nodes:
            exact_match_count += 1

        if exp_rel:
            relevant_total += 1
            if len(exp_nodes & pred_nodes) > 0:
                at_least_one_match_count += 1

        # 1記事ごとのF1（両方空集合なら1.0）
        if len(exp_nodes) == 0 and len(pred_nodes) == 0:
            sample_f1_list.append(1.0)
        else:
            s_tp = len(exp_nodes & pred_nodes)
            s_fp = len(pred_nodes - exp_nodes)
            s_fn = len(exp_nodes - pred_nodes)
            _, _, s_f1 = compute_f1(s_tp, s_fp, s_fn)
            sample_f1_list.append(s_f1)

        # キーワードの一致評価（expected_keywords キーがある場合のみ）
        if "expected_keywords" in item and item["expected_keywords"] is not None:
            kw_eval_count += 1
            exp_kws = set(item["expected_keywords"])
            pred_kws = set(norm_kw)
            kw_tp += len(exp_kws & pred_kws)
            kw_fp += len(pred_kws - exp_kws)
            kw_fn += len(exp_kws - pred_kws)

        is_perfect = is_rel_ok and is_cat_ok and (exp_nodes == pred_nodes)
        details.append(
            {
                "id": item["id"],
                "title": item["title"],
                "is_perfect": is_perfect,
                "expected": {
                    "is_relevant": exp_rel,
                    "category": item.get("expected_category"),
                    "nodes": sorted(exp_nodes),
                    "keywords": item.get("expected_keywords"),
                },
                "predicted": {
                    "is_relevant": pred_rel,
                    "raw_is_relevant": pred.get("is_relevant"),
                    "category": norm_cat,
                    "raw_category": raw_cat,
                    "nodes": sorted(pred_nodes),
                    "raw_target_node_ids": pred.get("target_node_ids", []),
                    "raw_keywords": raw_kw,
                    "normalized_keywords": norm_kw,
                },
            }
        )

    node_f1s = {}
    for node in ALL_NODES:
        p, r, f1 = compute_f1(stats[node]["tp"], stats[node]["fp"], stats[node]["fn"])
        node_f1s[node] = {"precision": round(p, 3), "recall": round(r, 3), "f1": round(f1, 3)}

    kw_p, kw_r, kw_f1 = compute_f1(kw_tp, kw_fp, kw_fn) if kw_eval_count > 0 else (0.0, 0.0, 0.0)

    macro_f1 = sum(v["f1"] for v in node_f1s.values()) / len(ALL_NODES)
    total_tp = sum(s["tp"] for s in stats.values())
    total_fp = sum(s["fp"] for s in stats.values())
    total_fn = sum(s["fn"] for s in stats.values())
    _, _, micro_f1 = compute_f1(total_tp, total_fp, total_fn)

    return {
        "relevance_accuracy": rel_correct / total,
        "category_accuracy": cat_correct / cat_target_count if cat_target_count > 0 else 0.0,
        "macro_f1": macro_f1,
        "micro_f1": micro_f1,
        "exact_match_rate": exact_match_count / total,
        "at_least_one_match_rate": at_least_one_match_count / relevant_total
        if relevant_total > 0
        else 0.0,
        "sample_avg_f1": sum(sample_f1_list) / total,
        "keyword_metrics": {"precision": kw_p, "recall": kw_r, "f1": kw_f1}
        if kw_eval_count > 0
        else None,
        "per_node_metrics": node_f1s,
        "mismatches": [d for d in details if not d.get("is_perfect")],
        "perfect": [d for d in details if d.get("is_perfect")],
    }


def main():
    with open("eval_dataset.json", encoding="utf-8") as f:
        dataset = json.load(f)

    print(f"=== 回帰評価開始（全 {len(dataset)} 件 × {NUM_RUNS} 回 / モデル: {MODEL_ID}）===\n")
    runs = [run_single_evaluation(dataset, i + 1) for i in range(NUM_RUNS)]

    metrics = ["relevance_accuracy", "category_accuracy", "macro_f1", "micro_f1"]
    summary = {}
    for m in metrics:
        vals = [r[m] for r in runs]
        summary[m] = {
            "mean": round(statistics.mean(vals), 4),
            "stdev": round(statistics.stdev(vals), 4) if len(vals) > 1 else 0.0,
        }

    avg_per_node = {
        node: {
            "f1": round(statistics.mean(r["per_node_metrics"][node]["f1"] for r in runs), 3),
            "precision": round(
                statistics.mean(r["per_node_metrics"][node]["precision"] for r in runs), 3
            ),
            "recall": round(
                statistics.mean(r["per_node_metrics"][node]["recall"] for r in runs), 3
            ),
        }
        for node in ALL_NODES
    }

    avg_exact = statistics.mean(r["exact_match_rate"] for r in runs)
    avg_hit = statistics.mean(r["at_least_one_match_rate"] for r in runs)
    avg_sample_f1 = statistics.mean(r["sample_avg_f1"] for r in runs)

    print("\n=========================================")
    print(f"【{NUM_RUNS}回実行 平均スコア (±標準偏差)】")
    print(
        f"関連性判定 Accuracy : {summary['relevance_accuracy']['mean'] * 100:.1f}% (±{summary['relevance_accuracy']['stdev'] * 100:.1f}%)"
    )
    print(
        f"カテゴリ分類 Accuracy: {summary['category_accuracy']['mean'] * 100:.1f}% (±{summary['category_accuracy']['stdev'] * 100:.1f}%)"
    )
    print(
        f"マップ領域 Macro F1 : {summary['macro_f1']['mean']:.3f} (±{summary['macro_f1']['stdev']:.3f})"
    )
    print(
        f"マップ領域 Micro F1 : {summary['micro_f1']['mean']:.3f} (±{summary['micro_f1']['stdev']:.3f})"
    )
    print(f"記事完全一致率 (Exact Match) : {avg_exact * 100:.1f}%")
    print(f"記事部分一致率 (1つ以上一致) : {avg_hit * 100:.1f}%")
    print(f"記事平均 F1 (Sample F1) : {avg_sample_f1:.3f}")
    if runs[0].get("keyword_metrics") is not None:
        avg_kw_f1 = statistics.mean(r["keyword_metrics"]["f1"] for r in runs)
        avg_kw_p = statistics.mean(r["keyword_metrics"]["precision"] for r in runs)
        avg_kw_r = statistics.mean(r["keyword_metrics"]["recall"] for r in runs)
        print(f"キーワード一致 F1 : {avg_kw_f1:.3f} (P={avg_kw_p:.3f}, R={avg_kw_r:.3f})")
    print("-----------------------------------------")
    for node, m in avg_per_node.items():
        print(f"  - {node:<22}: F1={m['f1']:.3f} (P={m['precision']:.3f}, R={m['recall']:.3f})")
    print("=========================================")

    with open("eval_report.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "model_id": MODEL_ID,
                "num_runs": NUM_RUNS,
                "summary": summary,
                "per_node_avg_f1": avg_per_node,
                "runs": runs,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )


if __name__ == "__main__":
    main()
