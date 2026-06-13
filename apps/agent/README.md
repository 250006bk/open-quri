# Quri Agent

単体で動く Quri の RAG agent です。教材の事前索引（`index.sqlite`）に対する
ローカル検索（キーワード + ベクトル）と、learning-app に接続できる API サーバ
（後続 PR で追加予定）で構成します。

- 検索エンジン本体: [`packages/chat-core`](../../packages/chat-core)（`quri-chat-core`）
- 検索の実装: sqlite による `Retriever` 実装（このアプリの `src/infrastructure/retrieval/`）

## 必要なもの

- [uv](https://docs.astral.sh/uv/)
- OpenAI API キー（チャット応答とクエリ埋め込みに使用。各自で用意）

## セットアップ

```bash
cd apps/agent
uv sync --all-extras
```

## 教材索引（index.sqlite）の作り方

教材ディレクトリを用意し、`manifest.json` で構成を記述します。
対応形式は当面テキスト教材（`.txt` / `.md`）のみです
（PDF / ipynb の索引化は VLM OCR に依存するため Phase 3 で対応予定）。

```
data/materials/
├── manifest.json
├── nn.txt
└── prob.txt
```

`manifest.json` の例:

```json
{
  "courses": [
    {
      "slug": "ml-basics",
      "title": "機械学習入門",
      "lectures": [
        {
          "slug": "nn",
          "title": "ニューラルネットワーク",
          "materials": [
            { "title": "NN 講義ノート", "file": "nn.txt" },
            { "title": "非公開ドラフト", "file": "draft.txt", "visible": false }
          ]
        }
      ]
    }
  ]
}
```

- `file` は教材ディレクトリからの相対パス
- `visible: false` の教材は検索（LLM への文脈提供）には使われますが、
  受講者への出典表示には出ません（matsuolab/quri と同じ可視性セマンティクス）

索引の生成（埋め込み生成に OpenAI 鍵が必要です。`text-embedding-3-large` を使用）:

```bash
OPENAI_API_KEY=sk-... uv run python scripts/build_index.py \
  --materials-dir data/materials --output data/index.sqlite
```

## 教材の差し替え

1. 教材ディレクトリの `.txt` / `.md` と `manifest.json` を編集する
2. `build_index.py` を再実行する（`index.sqlite` は毎回作り直されます）

索引のスキーマは migration を持ちません。スキーマバージョンが合わない・壊れた場合は
`index.sqlite` を削除して再生成してください。

## テスト・lint

```bash
uv run pytest
uv run ruff check --fix . && uv run ruff format .
```

テストはフェイク埋め込みを使うため OpenAI 鍵なしで実行できます。

## 構成

```
src/infrastructure/
  index_db.py                  # index.sqlite のスキーマ・接続
  index_builder.py             # manifest + テキスト教材 → 索引生成
  chunking.py                  # チャンク分割（matsuolab/quri の pipeline のコピー、150/20 トークン）
  embeddings.py                # Embedder Protocol と OpenAI 実装
  retrieval/sqlite_retriever.py  # keyword / vector の Retriever 実装
scripts/build_index.py         # 索引ビルド CLI
```

検索の挙動は matsuolab/quri の検索ツールに合わせています:

- keyword: トークン OR マッチ + ヒット数降順（ILIKE 互換の LIKE 検索）
- vector: コサイン類似度の総当たり、チャンク一致をブロック全文に展開（Small-to-Big）
- visible は検索層でフィルタしない（出典表示の境界はエンジン側）
- scope ヒット 0 件でも scope なしへのフォールバック検索はしない
