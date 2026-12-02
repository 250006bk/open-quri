# HTML の教材の作り方

学ぶ人と確かめた前提知識と、できるようになりたいことをもとに、操作しながら学べる教材を 1 つの HTML ファイルで書く。

# ファイルの形

- 1 つの完全な HTML 文書にする。`<!doctype html>` で始め、`<html lang="ja">` と、下の雛形の 2 つの `<meta>` を書く。
- CSS は `<style>`、JavaScript は `<script>` に書き、すべてをファイルの中に収める。`type="module"`・`import`・ビルドは使わない。
- JavaScript は小さく、ライブラリを使わずに書く。関数は使う前に定義する。
- 全体で 30 万文字まで（超えると保存されない）。

```html
<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>題</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; padding: 16px; font: 16px/1.7 system-ui, sans-serif; color: #1f2328; background: #ffffff; }
</style>
</head>
<body>
  <h1>題</h1>
  <p>この教材で身につけること</p>
  <ul><li>身につけること 1</li></ul>
  <section data-objective="身につけること 1">
    <!-- 操作する部品 -->
    <p id="feedback" aria-live="polite"></p>
    <button type="button" id="reset">やり直す</button>
  </section>
  <script>
    function reset() { /* 初めの状態に戻す */ }
    document.getElementById("reset").addEventListener("click", reset);
  </script>
</body>
</html>
```

# 外から読み込まない

教材は囲われた枠の中に表示され、外からの読み込みは止められて problems に出る。

- CDN のスクリプト・スタイル・フォントや、外部の画像を使わない。フォントは端末のもの（`system-ui, sans-serif`）を使う。
- 画像は、HTML に直接書く SVG か `data:` の URL だけにする。
- fetch・XMLHttpRequest・WebSocket・iframe を使わない。form を送信しない（入力は JavaScript で読み、`<button type="button">` で受ける）。

# 枠の中で使えないもの

次のものは、エラーになるか何も起きない。

- `alert`・`confirm`・`prompt`（知らせることは画面の中に書く）
- `localStorage`・`sessionStorage`・`document.cookie`（状態は変数に持つ。開き直すと初めからになる）
- `window.open`、リンクでのページの移動、`location` の書き換え

# 見た目

- 幅 360px で横にはみ出さない（保存の前に、この幅で確かめる。教材の欄は約 480px で、学ぶ人が広げたり狭めたりする）。広い幅でも崩れないよう、固定の幅を使わず、`max-width: 100%`・折り返す flex や grid で並べる。SVG には `viewBox` を書き、`width: 100%` にする。
- 背景は明るい色に固定し、文字との差を十分にとる（暗い表示には切り替えない）。文字は 16px 以上にする。
- 開いたときに中身（題・説明・部品）が見えるようにする。

# 操作

- `<button>`・`<input>`・`<select>` などの部品を使い、見えるラベル（`<label>` やボタンの文字）を付ける。クリックで動く `<div>` にしない。
- キーボードでも操作できるようにし、フォーカスの枠を消さない。
- どのボタンを、どの順番で、入力が空のまま押しても、エラーにならないようにする（保存する前に、すべてのボタンを 1 回ずつ押して確かめる）。

# 学びの組み立て

- 冒頭に、題と「この教材で身につけること」（1〜3 個）を書く。
- 身につけることごとに、それを練習する部分の要素に `data-objective="身につけること"` を付ける。
- 操作するたびに、何が起きたか、合っているかをすぐ返す。返す文は `aria-live="polite"` の要素に書く。
- 間違えたときは、正解だけでなく、なぜ違うかと次に試すことを示す。
- やり直す（初めの状態に戻す）ボタンを置く。
- 練習のための教材で、成績はつけない。点数は目安として見せる。

# 結果を知らせる

学ぶ人が活動を終えたとき（最後の問いに答えた、目標の点に届いたなど）に、次を呼ぶ。

```js
quri.report({ completed: true, score: 4, maxScore: 5, detail: "5 問中 4 問正解" });
```

- `completed`（true か false）は必ず書く。`score`・`maxScore`・`detail` は、あるときだけ書く。
- `quri` は表示する側が用意する。自分で定義しない。いつもあるので、あるかどうかを確かめない。
