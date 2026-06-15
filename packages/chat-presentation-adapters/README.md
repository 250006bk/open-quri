# quri-chat-presentation-adapters

chat サブドメインの **outbound presentation adapter** 群。`quri-chat-core` の
ドメイン／イベント型を、受講者向け公開契約（`quri-contracts` の `py_models`）の
wire 表現へ変換する薄いスライスです。

learning-app に接続する複数サーバ（open-quri agent / matsuolab/quri apps/api）が
同一の変換を重複実装してドリフトするのを防ぐため、変換ロジックをここに一元化します。

## スコープ

- **担うもの**: domain/event → 公開契約の変換のみ
  - `sse_chat_serializer`: `ChatEvent` ストリーム → SSE 契約イベント列（`data:` 整形・`[DONE]` 終端含む）
  - （将来）threads / messages の domain → DTO マッパも同パッケージに集約しうる
- **担わないもの**: ルート定義・認可（auth）・DI・storage は各アプリの
  プレゼンテーション層に残す（driving 側はアプリ固有のため）

## 依存方向

`app → chat-presentation-adapters → {chat-core, contracts}`

`quri-chat-core` 本体は契約非依存に保つ（engine/domain だけを使う利用者が
`contracts` を引き込まないようにするため）。契約への依存はこのアダプタ層に閉じる。
