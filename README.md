# open-quri

[Quri](https://github.com/matsuolab/quri) の一部をオープンにしていくためのリポジトリです。AI × 教育の実験的なアイディアを、誰でも手元で試せる状態にすることを目指します。

> [!NOTE]
> 現在は **限定メンバー向けの非公開トライアル** 段階です。対外ライセンスは未確定で、参加規約・CLA の整備が完了するまでは招待されたメンバーのみが利用できます。詳細は matsuolab/quri の構想ディスカッション（matsuolab/quri#951）を参照してください。

## いま動かせるもの

1. **モックモード**: 受講者向け SPA **learning-app** を MSW のモックだけで単体起動。バックエンド・LLM の API キー・認証（Auth0）はいずれも不要
2. **RAG agent モード**: 単体で動く RAG agent（`apps/demo-api`）に learning-app を接続し、教材のローカル検索つきチャットを体験。必要なのは各自の OpenAI API キーのみ

```
apps/
  learning-app/     # 受講者向け React SPA
  demo-api/         # 単体で動く RAG agent（FastAPI + sqlite ローカル検索）
packages/
  ui/               # @quri/ui            共有 UI コンポーネント
  material-viewer/  # @quri/material-viewer 教材ビューア（PDF / ipynb）
  auth-react/       # @quri/auth-react    ログイン（useAuth()。Auth0 / 汎用 OIDC）
  contracts/        # @quri/contracts     受講者向け API 契約
  chat-core/        # quri-chat-core      chat ドメイン + RAG チャットエンジン（Python）
  ast-grep-rules/   # quri-ast-grep-rules ESLint と ruff にない自作の lint ルール（ast-grep・Python）
```

## 必要なもの

- Node.js 24（`.nvmrc` 参照）
- pnpm 10（`packageManager` でピン留め済み）
- （demo-api モードのみ）[uv](https://docs.astral.sh/uv/) と OpenAI API キー

## 起動

```bash
pnpm install
pnpm dev            # http://localhost:5173
```

`pnpm dev` は demo-api の前提（uv / OPENAI_API_KEY / ANSWER_AGENT_MODEL_NAME / 教材索引）が揃っていれば **demo-api + learning-app を同時起動**し、揃っていなければ案内を表示して **MSW モックモード**で起動します。モックモードを明示するには `pnpm dev:mock` を使います。

demo-api モードのセットアップ（環境変数・教材索引の作り方・教材の差し替え）は [`apps/demo-api/README.md`](apps/demo-api/README.md) を参照してください。

> [!NOTE]
> 教材は同梱していません。`apps/demo-api/README.md` の手順で索引（`index.sqlite`）を生成するか、
> 配布された `index.sqlite` と教材ファイルを受け取った場合は `apps/demo-api/README.md` の
> 「配布された教材索引（index.sqlite）を使う」に従って配置してください。

## 動作確認用のサンプル教材（モックモード）

MSW モックモードで教材ビューア（PDF / Jupyter Notebook）を手元で確認するには、**任意の** PDF / ipynb を以下の名前で配置してください。モックハンドラがこれらを教材の中身として参照します。

| 配置先 | 用途 |
|--------|------|
| `apps/learning-app/public/sample_portrait.pdf` | 縦向きの PDF 教材 |
| `apps/learning-app/public/sample_landscape.pdf` | 横向きの PDF 教材（講義スライド等） |
| `apps/learning-app/public/sample_notebook.ipynb` | 演習ノートブック |

権利保護のためサンプル教材はリポジトリに同梱していません。これらのパスは `.gitignore` で除外済みなので、配置したファイルがコミットされることはありません。未配置の場合は教材ビューアがファイルを読み込めず 404 になりますが、それ以外の機能は問題なく動作します。

## テスト / Lint

```bash
pnpm test           # 各ワークスペースの単体テスト
pnpm lint           # TypeScript の各パッケージの ESLint
pnpm format         # Prettier
```

Python のパッケージ（`packages/` と `apps/` の下で `pyproject.toml` を持つもの）は、ルートの `pyproject.toml` で 1 つの [uv workspace](https://docs.astral.sh/uv/concepts/projects/workspaces/) にまとめ、外部の依存の版を ルートの `uv.lock` 1 つで固定しています。テストと lint は、パッケージのディレクトリで流します。

```bash
cd packages/chat-core
uv sync --all-extras   # このパッケージとそれが使う依存だけを、ルートの .venv に入れる
uv run pytest
uv run ruff check . && uv run ruff format --check .
```

- `.venv` はルートの 1 つを共有します。別のパッケージのディレクトリで `uv sync` すると、そのパッケージの依存に入れ替わります。すべてのパッケージの依存を入れるには、ルートで `uv sync --all-packages --all-extras` を流します
- 依存を足したり上げたりしたら、`uv lock` でルートの `uv.lock` を更新します。パッケージ間の依存は `tool.uv.sources` の `workspace = true` で指します

ESLint と ruff にない自作のルール（Python の複数行コメントの禁止など）は、PR で追加した行だけを検査します。使い方は [`packages/ast-grep-rules/README.md`](packages/ast-grep-rules/README.md) を参照してください。

## 貢献・脆弱性の報告

- 現在、メンテナー以外からの Pull Request は受け付けていません。提案やバグ報告は Issue で受け付けています。詳しくは [CONTRIBUTING.md](CONTRIBUTING.md) を参照してください。
- 脆弱性は公開の Issue には書かず、[SECURITY.md](SECURITY.md) の手順で非公開で報告してください。

## 開発上の注意

- このリポジトリの Git 履歴は将来の一般公開を前提に扱います。**秘密情報（API キー・トークン・本番のホスト名やバケット名など）は一切コミットしないでください。**
- API 契約は受講者向けの必要最小限のみを公開します。非公開エンドポイントの形状を持ち込まないでください。
- 教材のドキュメント（多言語教材）の契約の意味は [多言語教材の公開契約](docs/multilingual-materials-contract.md) を参照してください。
- Claude Code / Codex の共通設定を変更する場合は、[AI agent 設定の SSOT](docs/agent-configuration.md)を参照してください。
