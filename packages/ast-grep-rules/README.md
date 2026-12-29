# quri-ast-grep-rules

ESLint と ruff にない自作の lint ルールを置くパッケージです。レビューで繰り返し出る指摘を、人のレビューではなく CI で止めるために使います。

- ESLint・ruff にあるルールはここに移さず、それぞれの設定で有効にします
- TypeScript の自作ルールは [`@quri/eslint-config`](../eslint-config) に置きます。ただし、既存の違反が多く、追加した行だけに当てたいルールはここに置きます
- ここには、構文の形で書けるルールを [ast-grep](https://ast-grep.github.io/) で、ast-grep で書けないルールを Python のスクリプトで置きます

## ルール

| ID | 実装 | 内容 |
|---|---|---|
| `py-domain-dataclass-frozen` | ast-grep（[`rules/`](rules)） | `domain` ディレクトリの下の dataclass は `frozen=True` にする |
| `py-multiline-comment` | `tokenize`（[`py_multiline_comments.py`](src/quri_ast_grep_rules/py_multiline_comments.py)） | コメントは 1 塊 1 行までにする |
| `yaml-multiline-comment` | ast-grep のコメントの位置（[`yaml_multiline_comments.py`](src/quri_ast_grep_rules/yaml_multiline_comments.py)） | `.github/workflows/` のワークフローのコメントは 1 塊 1 行までにする |
| `hcl-schema-table-created-at` | ast-grep（[`rules/`](rules)） | Atlas の `schema.hcl` のテーブルには `created_at` 列を置く |
| `hcl-schema-no-check-in` | ast-grep（[`rules/`](rules)） | Atlas の `schema.hcl` で、1 つの列をリテラルの集合に絞るだけの `CHECK`（`col IN (...)`・`col = ANY (ARRAY[...])`）を書かず、enum にする（`NOT IN`、列との比較、他の条件との組み合わせは対象にしない） |
| `html-raw-control` | ast-grep（[`rules/`](rules)） | HTML にボタン・入力欄などを直接書かない |
| `css-raw-control` | ast-grep（[`rules/`](rules)） | CSS で `button` や `input` などのタグに見た目を付けない |
| `css-raw-color` | ast-grep（[`rules/`](rules)） | CSS に色を直接書かず、デザイントークンを使う |
| `ts-created-control`・`tsx-created-control` | ast-grep（[`rules/`](rules)） | `createElement` でボタン・入力欄などを作らない |
| `tsx-raw-control` | ast-grep（[`rules/`](rules)） | React の画面にボタン・入力欄などを直接書かない |
| `tsx-restyled-button`・`tsx-restyled-badge`・`tsx-restyled-field` | ast-grep（[`rules/`](rules)・[`utils/`](utils)） | 共通の部品の大きさ・形・色・文字を `className` で上書きしない |
| `ui-suppression-reason` | ast-grep のコメントの位置（[`suppression_reason.py`](src/quri_ast_grep_rules/suppression_reason.py)） | 画面のファイル（`.tsx`・`.ts`・`.html`・`.css`）の抑制コメントに理由を書く |

`py-multiline-comment` と `yaml-multiline-comment` は、TypeScript の `quri/no-multiline-comment` と同じ数え方をします。

- 改行 1 つだけで隔てたコメントを 1 塊と数えます。空行で区切ったコメントは別の塊です
- 行末のコメントの次の行にコメントを書くと、同じ塊になります。行末のコメントが続くだけなら塊になりません
- Python の docstring と、YAML の引用符・ブロックスカラー（`run: |` のシェルのコメントを含む）の中の `#` は対象にしません
- Python では `# noqa`・`# type:`・`# pragma`・`# ruff:` などのツール向けの指示コメントと、shebang・coding 宣言は数えません
- YAML では `# yaml-language-server:`・`# yamllint`・`# zizmor:` などのツール向けの指示コメントは数えません

ast-grep のルールは構文木だけを見て空行を区別できないので、これらのルールは ast-grep のルールとしては書かず、Python の `tokenize` や ast-grep で取り出したコメントの位置から塊を数えています。

## 共通の部品を使わない UI を止める

画面のボタン・入力欄・選択欄・ダイアログは、`@quri/ui` か、learning-app の `components/ui` の部品で作ります。`html-raw-control` から `tsx-raw-control` までのルールは、`button`・`input`・`select`・`textarea`・`dialog` を直接書いたものを報告します。共通の部品そのもの、テスト、ストーリーと、色を定義する `src/index.css`・`src/theme.css` は対象にしません。

一覧の行のように合う部品がないときは、理由を付けて個別に許します。

```tsx
<button // ast-grep-ignore: tsx-raw-control -- 一覧の行で、合う部品がない
  type="button"
>
```

```html
<!-- ast-grep-ignore: html-raw-control -- 理由 -->
<button type="button">…</button>
```

JSX の `{/* ast-grep-ignore: … */}` を前の行に書いても、同じ行に `{` があるため次の行には効きません。上のようにタグの中に書いてください。

### 共通の部品の見た目を上書きしない

`Button`・`Badge`・`Input`・`Textarea`・`SelectTrigger` の `className` に書いてよいのは、置く側が決めるものだけです。

| 書いてよい | 書かない |
|---|---|
| 幅（`w-full`）、外側の余白（`-mr-2`）、配置（`flex-1`・`self-start`・`absolute`）、文字の寄せと折り返し（`text-start`・`truncate`） | 高さ（`h-11`・`size-11`）、内側の余白（`px-3`・`gap-2`）、角の丸み・枠・影、背景、文字の大きさ・太さ・色 |

- `Button` は `size` と `variant` で、`Badge` は `variant` で選びます。何度も要る見た目は、部品に `variant` を足します
- `Textarea` の高さは、書かせたい行数に合わせて置く側が決めるので許します
- `DialogContent`・`PopoverContent`・`Card` のような入れ物は、中身に合わせて大きさと余白を決めるので対象にしません

1 か所だけの事情なら、`className` の上の行に理由を書いて許します。

```tsx
<Button
  size="icon-sm"
  // ast-grep-ignore: tsx-restyled-button -- 理由
  className="size-11"
/>
```

### 見つけられないもの

次のものは見つけられないので、Storybook の画面を見て確かめます。

- `div` をボタンのように使うことや、似た部品を新しく作ること
- 変数に入れて渡したクラスでの、共通の部品の見た目の上書き
- 余白や配置などの見た目と、`white` のような名前の色

## 既存の違反の扱い

違反を凍結するファイルは持ちません。`check-ast-grep-rules` は、base との merge base から追加した行に掛かる違反だけを報告します。

- 違反の一部の行でも追加した行なら、その違反を報告します。既存の 2 行のコメントに 3 行目を足すと、3 行の塊として報告します
- 既存の違反がある行を編集すると、その行は追加した行になるので報告します
- 作業ツリーのファイルを検査します。git が追跡していない新しいファイルは差分に出ないので、検査する前に `git add` してください

## 使い方

```bash
cd packages/ast-grep-rules
uv sync --all-extras
uv run ast-grep test --skip-snapshot-tests   # ast-grep のルールのテスト
uv run pytest                                # スクリプトのテスト
uv run check-ast-grep-rules origin/main         # origin/main から追加した行の違反を報告する
```

パスを続けて渡すと、そのパスの中の追加した行だけを検査します（例: `check-ast-grep-rules origin/main apps/api/schema/schema.hcl`）。パスはリポジトリの根からの相対パスです。

`check-ast-grep-rules` は、違反を GitHub Actions の annotation（`::error file=…,line=…::…`）の形で出力し、違反があれば 1 で終わります。どのディレクトリから実行しても、リポジトリの根からの相対パスで検査します。

CI では [`.github/workflows/lint.yml`](../../.github/workflows/lint.yml) が、ルールのテストと、PR で追加した行の検査を実行します。

## ビルド用の依存を wheel に限る

外部の依存は、CI の `uv sync`・`uv run` に `--no-build` を付けて、sdist からビルドしないようにしています。リポジトリの Python のパッケージはルートの uv workspace のメンバーなので、`--no-build` でも uv がビルドします（uv 0.12.10 以降）。

自前のパッケージをビルドするときに uv が入れるビルド用の依存（`build-system.requires`）は、`uv.lock` に載りません。CI では [`.github/uv-ci.toml`](../../.github/uv-ci.toml) を `setup-uv` が `UV_CONFIG_FILE` で読ませ、ビルド用の依存の版を `build-constraint-dependencies` で決め、`no-build-package` で wheel に限ります。

`check-uv-build-requires` は、次を確かめます。

- 追跡しているすべての `pyproject.toml` の `build-system.requires` が、`.github/uv-ci.toml` の `no-build-package` にあるものだけか。ないもの（sdist からビルドされうる）を書くと落ちます
- `no-build-package` と `build-constraint-dependencies` が、同じパッケージを並べているか（wheel に限ったものの版が決まっているか）

```bash
uv run check-uv-build-requires                  # 追跡しているすべての pyproject.toml を検査する
```

ビルド用の依存を変えるときは、`.github/uv-ci.toml` の 2 つの一覧を、`uv pip compile --only-binary :all: --python-version 3.13` で解決した版にそろえてください。

CI では [`.github/workflows/uv-build-requires.yml`](../../.github/workflows/uv-build-requires.yml) が、毎回の PR でこの検査を実行します。

## CI の filters がすべてのパッケージを覆う

`check-ci-filters` は、[`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) の `changes` ジョブの filters が、pnpm と uv の workspace のすべてのパッケージのディレクトリを覆っていることを確かめます。パッケージを足したのに filters に足し忘れると、そのパッケージだけを変えた PR で、どの検査も流れなくなるためです。

```bash
uv run check-ci-filters --always-checked packages/eslint-config --always-checked apps/desktop
```

- パッケージのディレクトリは、`pnpm-workspace.yaml` の `packages` のうち `package.json` のあるものと、ルートの `pyproject.toml` の uv workspace の `members` です
- `D/**` か、祖先のディレクトリの `A/**` のパターンが filters にあれば、そのディレクトリは覆われています。`D/sub/**` のような一部だけのパターンでは覆われません
- 変更によらず毎回流すジョブで確かめるパッケージは、`--always-checked` で渡します。渡したものがパッケージのディレクトリでなければ落ちます
- filters のパターンが、リポジトリにないパスを指していても落ちます（名前を変えたパッケージの古いパターンなど）

CI では [`.github/workflows/lint.yml`](../../.github/workflows/lint.yml) が、毎回の PR で実行します。

## ルールを足す

ast-grep のルールは、`rules/<id>.yml` にルールを、`rule-tests/<id>-test.yml` に報告するコード（`invalid`）と報告しないコード（`valid`）を書きます。ID は対象の言語の接頭辞（`py-` など）で始めます。ルールの書き方は [ast-grep のドキュメント](https://ast-grep.github.io/guide/rule-config.html) を参照してください。

ast-grep で書けないルール（空行・行番号・型が要るもの）は、`src/quri_ast_grep_rules` にスクリプトを足し、`cli.py` から呼びます。

## quri から使う

quri は open-quri を `vendor/open-quri` に submodule として置いています。quri のリポジトリの根から、次のように実行します。

```bash
uv run --project vendor/open-quri/packages/ast-grep-rules --locked --no-build check-ast-grep-rules origin/main
```

`--locked` は open-quri のルートの `uv.lock` で固定したバージョン（ast-grep を含む）を使うため、`--no-build` は依存の build script を実行しないためです。`--no-build` でもこのパッケージ自身は build されますが、古い uv では build できずに失敗します（uv 0.12.10 以降で通り、0.12.5 では失敗することを確かめました）。

`--project` は依存の解決だけに使い、検査の対象は実行したディレクトリのリポジトリ（quri）です。submodule の変更は検査しないので、`vendor/open-quri` の中のファイルは対象になりません。ルールのファイルは `vendor/open-quri` の中から読むので、pin を上げると新しいルールが効きます。

quri の CI では、次のように PR の base と比べます。merge base を求めるのに履歴が要るので、`fetch-depth: 0` で checkout します。

```yaml
- uses: actions/checkout@<sha>
  with:
    fetch-depth: 0
    submodules: true
- uses: astral-sh/setup-uv@<sha>
- name: Check ast-grep rules on added lines
  env:
    BASE_SHA: ${{ github.event.pull_request.base.sha }}
  run: uv run --project vendor/open-quri/packages/ast-grep-rules --locked --no-build check-ast-grep-rules "$BASE_SHA"
```
