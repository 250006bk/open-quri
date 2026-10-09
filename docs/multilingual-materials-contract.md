# 多言語教材の公開契約

教材の各言語版（document）を扱う公開契約（`packages/contracts`）の要点と、既存クライアント・保存済み参照の移行方針をまとめます。設計判断の背景は quri 側の ADR（matsuolab/quri#1795）と Epic（matsuolab/quri#1796）を参照してください。

## 用語

| 単位 | 契約上の表現 | 持つ情報 |
| --- | --- | --- |
| material（教材） | `MaterialDetail` / `MaterialListItem` | `id`、公開・ダウンロード可否、表示順、コース・講義への所属 |
| document（言語版） | `MaterialDocumentSummary` / `MaterialDocumentDetail` | `id`、`locale`、`title`、`indexing_status`、`revised_at`、形式固有の値 |
| revision | `revision_id`（引用・出典・問題生成入力） | document の取り込み履歴。言語は親 document から決まる |

1 つの教材につき 1 言語に 1 つだけ document が存在し、教材には常に 1 件以上の document が残ります。

## 通常閲覧の言語解決

`GET /v1/materials/{material_id}`・教材一覧は、閲覧可能な document から次の順に最初のものを選びます（同じ言語が複数の段階に現れる場合は重複を除きます）。

1. 受講生の設定言語（`DocumentResolutionReason.display_locale`）
2. 英語（`english`）
3. コースの主言語（`course_primary_locale`）
4. 残りの言語を言語コードの昇順に並べた先頭（`remaining_locale`）

応答の `document` が実際に選ばれた言語版、`document_resolution.reason` が選ばれた段階です。閲覧可能な document がない場合も同じ順序で選び、`content_url` は null になります（従来の閲覧不可と同じ扱い）。インデックス化の成否は閲覧条件に含めません。

## 特定の言語版を開く（引用・添付参照・ダウンロード）

`GET /v1/materials/{material_id}/documents/{document_id}` は言語を解決せず、指定された document だけを返します。チャット引用・教材添付参照・問題出典の遷移先と、特定言語版のダウンロード（`content_url`、可否は `downloadable`）に使います。

| 操作 | 言語の解決 | 対象がないとき |
| --- | --- | --- |
| 通常閲覧（`getMaterial`・一覧） | する | 閲覧可能な版がなければ `content_url: null` |
| 特定の言語版（`getMaterialDocument`） | しない | 404 `document_not_found`。別の言語版・同じ言語の再登録先へ置き換えない |

削除済みとアクセス範囲外は区別せず、どちらも `document_not_found` です。クライアントは「この教材（言語版）は利用できません」と案内し、他の言語版へ誘導しません。

## 言語版の管理（運営者向け）は本契約に含めない

運営者向け（`course[admin]`）の言語版の一覧・追加・更新・削除は、「API 契約は受講者向けの必要最小限のみを公開する」方針に従い、本契約に含めません。quri 側の非公開契約（`packages/contracts`）で Story 3（matsuolab/quri#1798）が定義します。本契約が決めているのは、次の前提だけです。

- 言語コードの誤りは更新ではなく、削除して再登録することで訂正する。このとき旧 document への引用は引き継がない。
- 拒否理由のエラーコードの語彙は、下表の `DocumentErrorCode` を共有する。操作ごとの拒否（重複言語・コース非対応言語・最後の版の削除）は Story 3 の受け入れ条件で確認する。

## エラー

教材の言語版に関するエラーは `MaterialDocumentErrorResponse`（`detail` と `DocumentErrorCode`）で返します。`detail` は利用者へそのまま伝えられる文言です。本契約の操作が返すのは `material_not_found` / `document_not_found` / `reference_document_required` で、言語版の追加・削除に関する 3 つの識別子は運営者向けの非公開契約が同じ語彙で返します。

| `error_code` | HTTP | 拒否理由・利用者へ伝える内容 |
| --- | --- | --- |
| `document_locale_duplicated` | 409 | 同じ教材に同じ言語の版がある。既存の版を更新するか、削除してから登録し直す |
| `document_locale_not_supported_by_course` | 422 | 言語がコースの対応言語ではない |
| `last_document_cannot_be_deleted` | 409 | 最後の言語版は削除できない。教材ごと削除する |
| `material_not_found` | 404 | 教材が存在しない・削除済み・アクセス範囲外 |
| `document_not_found` | 404 | 言語版が存在しない・削除済み・アクセス範囲外。別の版へ置き換えない |
| `reference_document_required` | 422 | 多言語登録の有効化後に、言語版を指定しない教材の添付参照を送った |
| `generation_input_revision_missing` | 409 | 問題生成の入力に確定できる revision がなく、生成を開始できない |
| `generation_input_document_deleted` | ジョブ失敗理由 | 生成処理中に入力 document が削除された。別の版へ置き換えず失敗にする |

## 引用・添付参照・問題出典

いずれも、実際に参照した document に固定します。閲覧時の言語設定で選び直しません。

- **引用**（`Citation`）: `document_id` / `document_locale` / `revision_id` / `page_number` で言語版・revision・箇所を特定します。言語版が削除された引用は応答から除外します（本文と保存済みの引用情報は残します）。
- **ストリーミングの引用**（SSE `source-document`）: 保存後の `Citation` と同じ情報を `documentId` / `documentLocale` / `revisionId` で運びます。いずれも任意で、旧サーバーは省略します。`revisionId` を特定できない場合は省略し、現在の revision で補いません。
- **教材添付参照**（`ContextReference` の `material`）: 閲覧中の `document_id` を送信時に記録します。固定するのは document だけで、revision・箇所は固定しません（同じ document の内容更新には追従します）。
- **問題生成の入力**: 運営者は `QuestionGenerationInputSelection`（document だけ）を選び、生成開始時に `QuestionGenerationInput`（document と revision）が確定します。
- **問題出典**（`QuestionSource`）: 教材（`material_id`）・document・revision・`page_number` と、生成時点の `title`・`excerpt` を区別して持ちます。言語版を削除しても問題とスナップショットは残し、元教材参照（`material_id` / `document_id`）だけが null になります。回答結果（`QuizAnswerResult`）は任意の `source` で出典を返します。

## 既存クライアント・保存済み参照の移行

### 互換性

このPRの変更は、すべて追加です。旧クライアントはそのまま動作します。

- 新しい応答フィールド（`document`・`document_resolution`・`document_id`・`document_locale`・`revision_id`）はすべて任意です。
- 旧フィールド（`title`・`indexing_status`・`revised_at`）は残し、選択された言語版の値を返します（`deprecated` の注記のみ。生成物の警告は出しません）。
- 添付参照の送信は `document_id` を省略できます。省略した旧クライアントの送信は、多言語登録の有効化前（教材ごとに document が 1 件）に限って受け付けます。

### 保存済みデータの固定

- 既存の引用・添付参照・問題出典は、material と document が 1 対 1 だった移行時点の document に固定します。
- 保存済みの revision 参照は維持します。revision が記録されていない旧引用・旧出典は `revision_id: null`（未特定）とし、現在の revision で補いません。
- 固定先を特定できない参照は `document_id: null` とし、利用不可として扱います。他の言語版へ結び直しません。
- 言語版の削除・再登録では、参照を新しい document へ付け替えません。

### 廃止の順序

1. **契約の追加（本PR）**: 任意フィールドとエンドポイントを追加する。
2. **サーバーの対応**: 新フィールドを常に返し、旧フィールドと同値にする。引用・添付参照・問題出典を移行時点の document へ固定し、旧形式の書き込みを終了する。
3. **クライアントの対応**: learning-app などが新フィールドを読み、`document_id` を送るように変える。
4. **多言語登録の有効化**: 旧形式書き込みの終了と、その間に増えた引用・添付参照・出典の差分移行が完了していることを条件にする。言語バックフィルの完了だけでは有効化しない。
5. **旧フィールドの撤去**: 旧クライアントが残っていないことを確認してから、`title`・`indexing_status`・`revised_at` を撤去し、新フィールドを必須にする。撤去は別の契約変更として行う。

## 学習画面（learning-app）の対応

廃止の順序の手順 3 にあたる、学習画面の振る舞いです。

- **一覧・通常閲覧**: 1 教材 1 件で、選択された言語版（`document`）のタイトルと改訂日時を表示します。`document` を返さない旧サーバーでは旧フィールドで表示を続けます。最後に見ていたページ・ビューアの状態は、言語版ごとに持ちます（旧サーバーでは教材 ID）。
- **言語設定の変更**: 設定の保存後に、言語版が決まる教材の読み取り（教材詳細・コース／講義の教材一覧）はキャッシュごと捨てて再取得し、旧言語の版を表示し続けません。
- **ダウンロード**: 一覧に表示している言語版を `getMaterialDocument` で取得し、その版のタイトルから保存名を作ります。言語版が分からない旧サーバーの一覧は、従来どおり教材詳細から取得します。
- **引用**: 引用の `document_id`（SSE は `documentId`）で `getMaterialDocument` を呼び、記録された版・ページを開きます。404 `document_not_found` と、固定先を特定できない引用（`document_id: null`）は「この教材（言語版）は利用できません」とだけ案内し、チャット本文と引用の抜粋は残します。`document_id` を持たない旧サーバーの引用だけ通常閲覧で開きます。
- **教材添付参照**: ContextPicker で選んだ時点の言語版を `document_id` として送ります。送信前に言語設定を変えても付け替えません。
- **問題の出典**: 結果画面の回答（`QuizAnswerResult.source`）に出典を表示し、`material_id` / `document_id` / `revision_id` / `page_number` で生成時に固定された版・箇所を開きます（表示言語では選び直しません）。元の言語版が削除されて `material_id` / `document_id` が `null` の出典は「出典の記録なし」と表示し、問題・解説・抜粋は残して、削除済みの教材や別の言語版へ誘導しません。`source` を返さない旧サーバーでは何も表示しません。

SSE の `source-document` に言語版・revision を載せる対応（`documentId` / `documentLocale` / `revisionId`）は、サーバー側の実装が必要です。入れるまでの間、学習画面は旧サーバーの引用と同じ扱い（通常閲覧の解決）になります。

## 後続 Story が守る制約

- 契約の変更は本リポジトリを正とし、quri は上流のマージコミットへ pin する。未マージの一時 pin をリリース完了扱いにしない。
- 先行するPRのマージだけで複数言語版の登録を本番で有効化しない。上記の手順 4 の条件を満たしてから有効化する。
- 通常閲覧以外（引用・添付参照・問題出典・ダウンロード）では、言語設定による再解決とフォールバックをしない。
- 検索の言語指定は任意とし、無指定は全言語と言語メタデータのない既存ベクトルを対象にする。表示言語を自動的に検索条件へ加えない（この契約では検索リクエストを定義しない）。
- 運営者向けの言語版の一覧・追加・更新・削除は、quri 側の `packages/contracts`（非公開）で Story 3 が定義する。エラーコードの語彙は本契約の `DocumentErrorCode` を参照して揃える。
