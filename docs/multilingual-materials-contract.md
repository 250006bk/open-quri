# 多言語教材の公開契約

教材の各 document を扱う公開契約（`packages/contracts`）の意味をまとめます。設計判断と移行計画は quri 側の ADR（matsuolab/quri#1795）と Epic（matsuolab/quri#1796）を参照してください。

## 用語

| 単位 | 契約上の表現 | 持つ情報 |
| --- | --- | --- |
| material（教材） | `MaterialDetail` / `MaterialListItem` | `id`、公開・ダウンロード可否、表示順、コース・講義への所属 |
| document（ドキュメント） | `MaterialDocumentSummary` / `MaterialDocumentDetail` | `id`、`locale`、`title`、`indexing_status`、`revised_at`、形式固有の値 |

material（教材）は 1 つ以上の document を持ち、1 言語に 1 つだけ存在します。`locale` は ISO 639-1 の 2 文字の言語コードです。

## 通常閲覧の言語解決

`GET /v1/materials/{material_id}`・教材一覧は、閲覧可能な document から次の順に最初のものを選びます（同じ言語が複数の段階に現れる場合は重複を除きます）。

1. 受講生の設定言語
2. 英語
3. コースの主言語
4. 残りの言語を言語コードの昇順に並べた先頭

応答の `document` が実際に選ばれたドキュメントです。設定言語の版でないことは、`document.locale` と設定言語の比較で判別できます。閲覧可能な document がない場合も同じ順序で選び、`content_url` は null になります（従来の閲覧不可と同じ扱い）。インデックス化の成否は閲覧条件に含めません。

## 特定のドキュメントの取得

`GET /v1/documents/{document_id}`（`getMaterialDocument`）は言語を解決せず、指定された document だけを返します。チャット引用・教材添付参照の遷移先と、特定ドキュメントのダウンロード（`content_url`、可否は `downloadable`）に使います。document の ID は単独で一意で、親の教材は応答の `material_id` から辿ります。言語コードはパスの入力にしません（削除・再登録で同じ言語の別 document に置き換わり、参照の固定が破れるため）。

| 操作 | 言語の解決 | 対象がないとき |
| --- | --- | --- |
| 通常閲覧（`getMaterial`・一覧） | する | 閲覧可能な版がなければ `content_url: null` |
| 特定のドキュメント（`getMaterialDocument`） | しない | 404 `document_not_found`。別のドキュメント・同じ言語の再登録先へ置き換えない |

## 引用・添付参照

引用（`Citation`）と教材添付参照（`ContextReference` の `material`）は、実際に参照した document に固定します。閲覧時の言語設定で選び直しません。

- 引用は `document_id` / `document_locale` でドキュメントを、`page_number` で箇所を特定します。ドキュメントが削除された引用は応答から除外します。ストリーミング（SSE `source-document`）の引用も、同じ情報を `documentId` / `documentLocale` で運びます（省略される条件は下記）。
- 教材添付参照は、閲覧中の `document_id` を送信時に記録します。固定するのは document だけで、revision・箇所は固定しません（同じ document の内容更新には追従します）。送信時は ID を指定するか省略します（旧クライアント互換のため省略可能）。省略した添付参照は `reference_document_required`（422）で拒否されることがあります。
- `document_id`（引用では `document_locale` も）の null は、保存済みの参照を返す応答でのみ現れ、参照先のドキュメントを特定できないことを表します。利用不可として扱い、他のドキュメントへ結び直しません。
- `document_id` / `document_locale`（SSE では `documentId` / `documentLocale`）の**省略**は、`null` とは別の意味です。旧サーバーに加えて、言語が未確認のドキュメントを指す場合にも省略されます。省略されたときは参照先を判別できないため、クライアントは通常の教材取得（`getMaterial`）で開きます。固定先を特定できない（利用不可）ことを表すのは `null` だけです。

## エラー

教材のドキュメントに関するエラーは既存の `ErrorResponse`（`detail` と `error_code`）で返します。

| `error_code` | HTTP | 意味 |
| --- | --- | --- |
| `document_not_found` | 404 | ドキュメントが存在しない・削除済み・アクセス範囲外・教材ごと削除済み。これらは区別せず、別の版へ置き換えない |
| `reference_document_required` | 422 | `document_id` を省略した教材の添付参照が拒否された。省略した参照が常に拒否されるとは限らない |

## 非推奨フィールド

`MaterialDetail` / `MaterialListItem` の `title`・`indexing_status`・`revised_at` は非推奨です。選択されたドキュメントの値を返し、`document.title`・`document.indexing_status`・`document.revised_at` と同値です。新しいクライアントは `document` を読んでください。
