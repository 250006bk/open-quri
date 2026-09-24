# Quri Demo API

learning-app の動作確認用の簡易 API サーバ（受講者向け契約サブセット準拠・FastAPI）です。
教材の事前索引（`index.sqlite`）に対するローカル検索（キーワード + ベクトル）つきの
RAG チャットを、単体で動く形で提供します。

- 検索エンジン本体: [`packages/chat-core`](../../packages/chat-core)（`quri-chat-core`）
- 検索の実装: sqlite による `Retriever` 実装（このアプリの `src/infrastructure/retrieval/`）

## 必要なもの

- [uv](https://docs.astral.sh/uv/)
- OpenAI API キー（チャット応答とクエリ埋め込みに使用。各自で用意）

## セットアップ

```bash
cd apps/demo-api
uv sync --all-extras
```

## サーバの起動

教材索引（後述）を用意したうえで、環境変数を設定して起動します。

```bash
# .env または環境変数で設定
OPENAI_API_KEY=sk-...                  # 必須（チャット応答とクエリ埋め込み）
ANSWER_AGENT_MODEL_NAME=gpt-5.4        # 必須（OpenAI のモデル名）
INDEX_DB_PATH=data/index.sqlite        # 既定値
CHAT_DB_PATH=data/chat.sqlite          # 既定値（gitignore 済み・使い捨て）
MATERIALS_DIR=data/materials           # 既定値（教材ファイルの静的配信元）
PUBLIC_BASE_URL=http://localhost:8001  # 既定値（教材ファイルの配信 URL に使う）
CORS_ORIGINS=http://localhost:5173     # 既定値（learning-app の dev サーバ origin。複数はカンマ区切り）

uv run uvicorn "src.main:create_app" --factory --reload --port 8001
```

- 必須設定や索引が欠けている場合は、設定方法を案内するエラーで起動に失敗します
- 会話履歴は `chat.sqlite` に保存されます。壊れた場合は削除すれば空の状態で再生成されます
- バージョン分岐導入前など、現行スキーマと互換性のない `chat.sqlite` は自動移行されません。
  エラーの案内に従って旧DBを削除し、demo-apiを再起動して空のDBを再生成してください

## learning-app との接続

learning-app を**ローカル demo-api モード**（Auth0 なし・このサーバへ直接接続）で起動すると、
ブラウザから教材検索つきチャットを通しで試せます。

いちばん簡単なのはリポジトリルートの `pnpm dev` です。demo-api の前提
（`uv` / `OPENAI_API_KEY` / `ANSWER_AGENT_MODEL_NAME` / `data/index.sqlite`）が揃っていれば、
demo-api（`http://localhost:8001`）と learning-app（`http://localhost:5173`）を同時に起動し、
`VITE_API_BASE_URL=http://localhost:8001` を渡してローカル demo-api モードで繋ぎます
（揃っていなければ MSW モックモードにフォールバック）。手順の全体像はルートの
[`README.md`](../../README.md) を参照してください。

demo-api と learning-app を別々に起動したい場合:

```bash
# 1) このディレクトリで demo-api を起動（上記「サーバの起動」参照）
uv run uvicorn "src.main:create_app" --factory --reload --port 8001

# 2) 別ターミナルで learning-app をローカル demo-api モードで起動
#    apps/learning-app/.env.local に VITE_AUTH0_* が残っていると Auth0 モードに
#    なるため、ローカル demo-api モードでは空にしておくこと。
cd ../learning-app
VITE_API_BASE_URL=http://localhost:8001 pnpm dev   # http://localhost:5173
```

接続まわりの要点:

- **CORS**: ブラウザは `http://localhost:5173` から `http://localhost:8001` へ直接アクセスします。
  demo-api は `CORS_ORIGINS`（既定 `http://localhost:5173`）の origin を許可します。learning-app を
  別ポートで動かす場合はその origin を `CORS_ORIGINS` に追加してください。
- **認証なしの単一ユーザー**: ローカル demo-api モードは Auth0 を使いません。`PUT /v1/users/me` は
  冪等な no-op で、固定の `external_id`（`00000000-0000-0000-0000-000000000001`）を含む 200 を返します。
  ユーザー設定（表示言語など）は `chat.sqlite` に単一ユーザー分だけ保存されます。
- **教材ファイルの配信**: 教材本文は `MATERIALS_DIR` から `GET /static/materials/<file>` で配信されます。
  検索対象に索引化できるのは `.txt` / `.md` のみですが、ビューア表示用のファイルとしては
  `manifest.json` の `file` に置いた任意形式が静的配信されます。
- **未提供の機能**: 以下は open-quri では提供しておらず、該当 API はスタブ応答または未実装になります。
  いずれも画面は壊れず（サイレント劣化）、それ以外の受講者向け機能は通しで動作します。
  - 理解度チェック（クイズ）… スタブ応答（`422` / 空）
  - 講師質問インボックス（`/v1/users/me/instructor-questions`）… 未実装（`404` → インボックス空表示）
  - 推薦トピック（`/v1/users/me/recommended-topics`）… 未実装（`404` → 推薦 pill / サジェスト非表示）

## 配布された教材索引（index.sqlite）を使う

教材索引（`index.sqlite`）と教材ファイルを**配布された場合**は、自分で索引を作る必要は
ありません。配布物は `apps/demo-api/data/` にそのまま展開できる構成で配られます。索引には
チャンクの埋め込みが含まれており、**検索はこの SQLite だけで完結します**（別途ベクトル
データベースは不要です）。

1. 配布された `data/` ディレクトリを `apps/demo-api/` に展開する。既定パス
   （`INDEX_DB_PATH=data/index.sqlite` / `MATERIALS_DIR=data/materials`）に一致するため、
   パス系の環境変数を設定する必要はありません。

   ```
   apps/demo-api/data/
   ├── index.sqlite          # 教材索引（メタデータ + 本文ブロック + 埋め込み）
   └── materials/            # 教材ファイル（PDF 等。索引の materials.file_name と同名）
       └── ...
   ```

2. `OPENAI_API_KEY` と `ANSWER_AGENT_MODEL_NAME` を設定する（[サーバの起動](#サーバの起動)と同じ。
   OpenAI 鍵はクエリ埋め込みとチャット応答に使われます）。
3. [サーバの起動](#サーバの起動)の手順でサーバを起動し、learning-app から接続する。

```bash
# data/ を apps/demo-api/ に展開した状態で
uv run uvicorn "src.main:create_app" --factory --reload --port 8001
```

- 配布された索引は**そのまま使えます**。`build_index.py` を実行する必要はありません
  （実行すると索引が作り直されます）。
- 索引は読み取り専用です。起動時に「教材索引のスキーマバージョンが一致しません」と出た
  場合は、この demo-api のバージョンに合う `index.sqlite` を配布元から取得し直してください。
- 教材ビューアでファイルが 404 になる場合は、`MATERIALS_DIR` 内のファイル名が索引の
  `materials.file_name` と一致しているか確認してください。
- 配布された `index.sqlite` や教材ファイルはリポジトリにコミットしないでください
  （現状 `.gitignore` 済みなのは `chat.sqlite` のみです。必要なら `data/` を `.gitignore` に追加してください）。

## 教材索引（index.sqlite）の作り方

教材ディレクトリを用意し、`manifest.json` で構成を記述します。
対応形式はテキスト教材（`.txt` / `.md`）のみです
（PDF / ipynb の索引化は VLM OCR に依存するため未対応）。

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
- `google_drive_file_id`（任意）を付けると、その教材の閲覧画面に「Colab で開く」導線が出ます
  （`https://colab.research.google.com/drive/{id}` を新規タブで開く）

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
