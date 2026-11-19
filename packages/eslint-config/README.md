# @quri/eslint-config

TypeScript の各パッケージで共有する ESLint の設定です。今はコメントに関するルールだけを `comments` として提供します。

```js
import { defineConfig } from 'eslint/config'
import { comments } from '@quri/eslint-config'

export default defineConfig([comments])
```

## `comments` で落ちるもの

| ルール | 落ちるもの |
|---|---|
| `quri/no-multiline-comment` | 2 行以上のコメントの塊。連続する `//` のように、空行やコードを挟まずに続くコメントは 1 塊として数える。1 行に収まらない説明は、名前・型・テスト・PR 本文で表す |
| `no-warning-comments` | `TODO`・`FIXME`・`HACK`・`XXX` を含むコメント |
| `@eslint-community/eslint-comments/require-description` | `-- 理由` のない `eslint-disable` |
| `linterOptions.reportUnusedDisableDirectives` | 抑制する違反がない `eslint-disable` |

`eslint-disable` などの ESLint の指示、`@ts-expect-error`・`@ts-ignore`・`@ts-nocheck`・`@ts-check`、`prettier-ignore`、`/// <reference>` は、ツール向けの指示コメントなので `quri/no-multiline-comment` の対象外です。

## 既存の違反の凍結

導入時点の違反は、各パッケージの `eslint-suppressions.json` に `eslint --suppress-rule` で記録しています。新しい違反は記録に足さず、コメントを直してください。

凍結した違反を直すと、記録が実態より多くなり lint が落ちます。そのパッケージで `pnpm exec eslint . --prune-suppressions` を実行して記録を減らしてください。

## テスト

```bash
pnpm --filter @quri/eslint-config test:run
```
