# open-quri

[Quri](https://github.com/matsuolab/quri) の一部をオープンにしていくためのリポジトリです。AI × 教育の実験的なアイディアを、誰でも手元で試せる状態にすることを目指します。

> [!NOTE]
> 現在は **限定メンバー向けの非公開トライアル** 段階です。対外ライセンスは未確定で、参加規約・CLA の整備が完了するまでは招待されたメンバーのみが利用できます。詳細は matsuolab/quri の構想ディスカッション（matsuolab/quri#951）を参照してください。

## いま動かせるもの（Phase 1）

受講者向け SPA **learning-app** を、**MSW のモックだけで単体起動**できます。バックエンド API・LLM の API キー・認証（Auth0）はいずれも不要です。

```
apps/
  learning-app/     # 受講者向け React SPA（MSW モックで単体起動）
packages/
  ui/               # @quri/ui            共有 UI コンポーネント
  material-viewer/  # @quri/material-viewer 教材ビューア（PDF / ipynb）
  contracts/        # @quri/contracts     受講者向け API 契約（型のみ）
```

## 必要なもの

- Node.js 24（`.nvmrc` 参照）
- pnpm 10（`packageManager` でピン留め済み）

## 起動

```bash
pnpm install
pnpm dev            # http://localhost:5173 （MSW モックで起動）
```

`VITE_API_BASE_URL` を設定しない限り、API 呼び出しはすべて MSW のモックハンドラに解決され、Auth0 もバイパスされます。

## テスト / Lint

```bash
pnpm test           # 各ワークスペースの単体テスト
pnpm lint           # learning-app の ESLint
pnpm format         # Prettier
```

## 開発上の注意

- このリポジトリの Git 履歴は将来の一般公開を前提に扱います。**秘密情報（API キー・トークン・本番のホスト名やバケット名など）は一切コミットしないでください。**
- API 契約は受講者向けの必要最小限のみを公開します。非公開エンドポイントの形状を持ち込まないでください。

## ロードマップ

- **Phase 1（現在）**: learning-app をモックで単体起動。
- **Phase 2**: 単体で動く RAG agent（`apps/agent` + `quri-agent-core`）とサンプル教材を追加。
- **Phase 3**: 持ち込み教材の索引化 CLI（`indexer`）。
- **Phase 4**: パッケージ配布と matsuolab/quri への取り込み導線の安定化。
