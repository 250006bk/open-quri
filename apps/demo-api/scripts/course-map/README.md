# 講座マップニュースの更新

## 除外設定

[`news_filters.json`](./news_filters.json)で、取得対象外にする情報源とキーワードを指定します。

- `excluded_sources`: `fetch_news.py`の`RSS_FEEDS`にある情報源名。名前は大文字小文字を区別せず照合します。
- `excluded_keywords`: 記事タイトルまたはHTML除去後の概要に含まれる語句。大文字小文字を区別せず部分一致で照合します。

どちらも空配列なら除外しません。情報源はRSS取得前、キーワードはBedrock解析前に除外します。設定のJSON構文や値が不正な場合は、理由を標準エラーへ出し、スクリプトを終了コード`1`で終了します。GitHub Actionsではステップが失敗し、ニュース更新PRは作成されません。

## ローカル実行

AWSを使わずRSS取得とダミー解析を確認する場合:

```bash
cd apps/demo-api
uv run --locked python scripts/course-map/fetch_news.py --dry-run
```

本番モードはBedrockを呼び出し、リポジトリ内の`newsData.json`を更新します。ローカル実行にはAWS認証が必要です。GitHub Actionsでは本番モードの結果をPRにし、直接`main`へ反映しません。

## GitHub Actionsの実行モード

[Course map news workflow](../../../../.github/workflows/course-map-news.yml)は、手動実行と日次実行を受け付けます。日次実行は`COURSE_MAP_NEWS_DAILY_ENABLED`が文字列`true`の場合に限って実行されます。未設定または`false`が初期状態です。手動実行はこの変数の値にかかわらず利用できます。

日次実行の切り替えはリポジトリルートで行います。

```bash
gh variable set COURSE_MAP_NEWS_DAILY_ENABLED --body true -R 250006bk/open-quri
gh variable set COURSE_MAP_NEWS_DAILY_ENABLED --body false -R 250006bk/open-quri
gh variable list -R 250006bk/open-quri
```

`true`にしても即時実行はされず、次のスケジュールから有効になります。手動実行はGitHubの **Actions → Course map news → Run workflow**から行います。スケジュールはGitHub ActionsのUTC cronで設定され、現在は毎日03:17 JST相当です。

実行でニュースデータに差分があれば`automation/course-map-news`ブランチからPRを作成または更新します。差分がなければPRは作成されません。管理者がPRを確認してマージすると、`newsData.json`がアプリへ反映されます。

## 初回のAWS・GitHub設定

本番実行の前にAWS管理者が次を設定します。

1. AWS IAMにGitHub OIDCプロバイダーを登録します。URLは`https://token.actions.githubusercontent.com`、Audienceは`sts.amazonaws.com`です。すでにプロバイダーがあれば再利用します。
2. `250006bk/open-quri`の`main`ブランチからのOIDCだけを信頼するIAMロールを作成します。
3. ロールに、利用リージョンのNova Liteだけを対象とした`bedrock:InvokeModel`権限を付与します。
4. ロールARNをRepository Variable `AWS_ROLE_ARN`に登録します。

AWSアカウントIDを`<AWS_ACCOUNT_ID>`に置き換えた信頼ポリシー例:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Federated": "arn:aws:iam::<AWS_ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com"
      },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": {
          "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
          "token.actions.githubusercontent.com:sub": "repo:250006bk/open-quri:ref:refs/heads/main"
        }
      }
    }
  ]
}
```

既定リージョン`us-east-1`で使うBedrock権限の例:

```json
{
  "Effect": "Allow",
  "Action": "bedrock:InvokeModel",
  "Resource": "arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0"
}
```

自動生成PRのCIを動かすため、GitHub Appを作成し、対象リポジトリに`Contents: Read and write`と`Pull requests: Read and write`を許可してインストールします。App IDと秘密鍵はRepository Secrets `NEWS_PR_APP_ID`、`NEWS_PR_APP_PRIVATE_KEY`に登録します。App tokenを使うことで、`GITHUB_TOKEN`によるPR作成では抑止される後続CIも起動できます。
