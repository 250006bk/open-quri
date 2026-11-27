# @quri/auth-react

React アプリのログインを、認可サーバーの SDK から切り離して `useAuth()` で扱うためのパッケージです。learning-app などのアプリが使います。

## 入口

| import 元 | 中身 | 必要な SDK |
|---|---|---|
| `@quri/auth-react` | `useAuth`・型・`AuthError` / `LoginRequiredError`・`StaticAuthProvider` | なし |
| `@quri/auth-react/oidc` | `OidcAuthProvider`（汎用 OIDC・認可コードフロー + PKCE） | `oidc-client-ts` |
| `@quri/auth-react/auth0` | `Auth0AuthProvider` | `@auth0/auth0-react` |

SDK は任意の peerDependencies です。使う入口の SDK だけを入れてください。

## `useAuth()` の契約

- `status` は `loading` / `unauthenticated` / `authenticated` / `error` のどれか 1 つです。`error` のときだけ `error: AuthError` を持ちます。
- `getAccessToken()` の失敗は、いつも `AuthError` です。ログインし直しが必要なときは、その子クラスの `LoginRequiredError` です。SDK のエラーはそのまま渡しません（SDK のエラーは送った本文、つまり更新用トークンを持つことがあるため、コードとメッセージだけを写します）。
- `login()` / `logout()` は画面の移動で終わるので、戻り値は `void` です。始められなかったときは、`status` が `error` になります。

### `AuthError.code`

| code | 意味 |
|---|---|
| `login_required` | セッションが無い・切れた（`LoginRequiredError`） |
| `consent_required` / `interaction_required` / `invalid_grant` | 認可サーバーがログインし直しを求めた（`LoginRequiredError`） |
| `logged_out` | ログアウトして移動を待っているページで呼ばれた。ログインを始めない |
| `network_error` | 通信の失敗・時間切れ。ログインし直しでは直らないので、再読み込みを案内する |
| `unknown` | 上のどれにも当たらない失敗 |
| そのほか | 認可サーバーが返した OAuth / OIDC のエラーコード（例: `access_denied`・`server_error`） |

## `OidcAuthProvider` のセッション

- セッション（アクセストークン・更新用トークン）は `localStorage` に置き、同じブラウザの全タブで共有します。新しいタブでもログインし直しません。
- ログアウトは全タブに及びます。押したタブが印を書き、ほかのタブは `storage` イベントでそれを受けてトップへ移ります。セッションの削除と更新用トークンの取り消しは、移った先のページが行います。
- 共有のセッションが別の利用者に入れ替わったら（共用の端末でほかのタブから別の人がログインしたときなど）、ほかのタブは次の `getAccessToken()` で気づきます。画面に出している利用者と比べて、違えばトークンを返さずに `logged_out` で失敗し、トップへ移ります。それまでは前の利用者の画面のままです。
- 取り直しとログアウトの仕上げは、Web Locks API でタブをまたいで 1 つずつ行います。同じ更新用トークンを 2 回使わないためです（Web Locks API の無いブラウザでは、タブの中だけでそろえます）。
- アクセストークンは、期限まで 60 秒を切ったら使う前に取り直します。認可サーバーが期限（`expires_in`）を返さなければ、使えるものとして扱います。この場合はサーバー側で期限が切れても取り直さないので、ログインし直すまで API に断られ続けます。期限を返す認可サーバーにつないでください。
- 「戻る」でメモリから復元（bfcache）されたページは、ほかのタブでの変化を受け取れていないので、読み込み直します。
- セッションと印のキーは `quri.auth.` で始まる固定の名前です。SDK がログインの state に使う `oidc.` と分けているので、URL の `state` を細工してもセッションは消せません。同じ origin に 2 つのアプリを置くと、セッションと印を共有します。

## 認可サーバーに求める設定（OIDC）

更新用トークンをブラウザの `localStorage` に置くため、XSS があると読まれます。被害を抑えるのは認可サーバー側の設定です。

- **public client（PKCE）** として登録し、ログイン後に戻る URL を許可する
- **`offline_access`** で更新用トークンを発行する
- **更新用トークンの入れ替え（rotation）** と **有効期間の上限** を設定する
- **取り消しのエンドポイント**（`revocation_endpoint`）を discovery に載せ、ブラウザから **CORS** で呼べるようにする。取り消せないと、ログアウトしても更新用トークンはサーバー側で有効なまま残ります（失敗・時間切れは `console.warn` に残します）
- **`prompt=login`** を守る。ログアウトの次のログインではパスワードを求めるため、これを送ります。無視されると、ログアウトしてもボタン 1 つで同じ利用者に戻ります

## ログアウトで認可サーバー側のセッションを終わらせない理由

`logout()` は、この端末のセッションを消して更新用トークンを取り消し、次のログインに `prompt=login` を付けます。認可サーバー側のログイン状態（SSO のセッション）は終わらせません（RP-initiated logout をしない）。

- 認可サーバー側のログイン状態は、ほかのアプリと共有していることがあります。そのログイン状態を持つアプリではなく、権限を借りるクライアントとしてつなぐ構成では、クライアントのログアウトで持ち主のログイン状態を終わらせられない（終わらせるべきでない）ことがあります。
- たとえば WorkOS AuthKit の Connect（OAuth アプリ）は、discovery に `end_session_endpoint` を持たず、アクセストークンの `sid` もセッションではなく同意（consent）の ID です。クライアントには、ログイン状態を終わらせる手段が渡されません。
- そのため、共用の端末で前の利用者に戻らないことは、認可サーバーが `prompt=login` を守ることと、`localStorage` の印（`quri.auth.prompt-login`）が残っていることの 2 つに頼っています。
- **制約:** ブラウザでこのサイトのデータを消すと、印も消えます。認可サーバー側のログイン状態が有効なままなら、次のログインはパスワードを求めずに前の利用者に戻ります。

`end_session_endpoint` を持ち、クライアントがログイン状態を終わらせてよい認可サーバーにつなぐときは、`oidc-client-ts` の `signoutRedirect`（`id_token_hint` と `post_logout_redirect_uri`）でログアウトを要求する形に変えてください。
