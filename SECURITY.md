# セキュリティポリシー

## 脆弱性の報告

脆弱性を見つけた場合は、**公開の Issue・Pull Request・Discussion には書かないでください。** 修正が出る前に内容が公開されると、悪用されるおそれがあります。

代わりに、GitHub の非公開の脆弱性報告（private vulnerability reporting）で報告してください。

1. このリポジトリの **Security** タブを開く
2. **Report a vulnerability** を選ぶ
3. フォームに内容を書いて送信する

報告フォームへの直接のリンク: <https://github.com/matsuolab/open-quri/security/advisories/new>

報告の内容は、報告者とメンテナーにだけ見えます。

## 報告に含めてほしいこと

- 脆弱性の種類と、影響を受けるコンポーネント（例: `apps/learning-app`、`apps/demo-api`、`packages/chat-core`）
- 再現手順（再現に使ったコミットやバージョン、設定を含む）
- 想定される影響（何ができてしまうか）
- 分かっていれば、修正や回避の方法

## 対象

このリポジトリにあるコードが対象です。このリポジトリが依存しているライブラリ自体の脆弱性は、そのライブラリのプロジェクトへ報告してください。
