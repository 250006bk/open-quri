# quri-chat-presentation-adapters

chat サブドメインの **outbound presentation adapter** 群。`quri-chat-core` の
ドメイン／イベント型を、受講者向けに **SSE で配信するイベント形式**（`contracts/sse/chat-stream-event.json`
で定義された公開イベント契約）へ変換する薄いスライスです。

learning-app に接続する複数サーバ（open-quri agent / matsuolab/quri apps/api）が
同一の変換を重複実装してドリフトするのを防ぐため、変換ロジックをここに一元化します。

## スコープ

- **担うもの**: domain/event → SSE 配信イベント形式への変換のみ
  - `sse_chat_serializer`: `ChatEvent` ストリーム → SSE イベント列（`data:` 整形・`[DONE]` 終端含む）
  - （将来）threads / messages の domain → DTO マッパも同パッケージに集約しうる
- **担わないもの**: ルート定義・認可（auth）・DI・storage は各アプリの
  プレゼンテーション層に残す（driving 側はアプリ固有のため）

## 依存方向と SSE イベントモデル

`app → chat-presentation-adapters → chat-core`

このパッケージは **`quri-contracts` に依存しません**。SSE で配信するイベントモデル（`ChatStream*`・
`DataThreadPayload`・`FinishReason`・`SourceType`・`StreamErrorCode`）は
`contracts/sse/chat-stream-event.json`（SSE 配信イベントの公開契約の SoT・TS/py 共通）から
このパッケージ内の `sse_models.py` に生成して同梱します。

これにより、matsuolab/quri apps/api（private 込みの superset `quri-contracts`）と
open-quri agent（公開 subset の `quri-contracts`）の双方が、contracts の名前衝突なく
同一アダプタを利用できます。serializer は数個の SSE イベント型しか必要としないため、
API 契約パッケージ全体に依存させない方が結合も小さく済みます。

### SSE イベントモデルの再生成

`chat-stream-event.json` を変更したら再生成します（出力 `src/quri_chat_presentation_adapters/sse_models.py`）:

```bash
uv run --extra dev datamodel-codegen \
  --input ../contracts/sse/chat-stream-event.json \
  --input-file-type jsonschema \
  --output src/quri_chat_presentation_adapters/sse_models.py \
  --output-model-type pydantic_v2.BaseModel \
  --use-annotated --use-double-quotes --use-title-as-name \
  --target-python-version 3.13 --disable-timestamp

# 生成物は black の既定行長で整形されるため、リポジトリの行長（100）へ揃え直す
uv run --extra dev ruff format src/quri_chat_presentation_adapters/sse_models.py
```
