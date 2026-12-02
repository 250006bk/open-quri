// スライドの Marp のテーマ（meridian）。配置は下のクラスだけを使い、教材ごとに CSS は書かせない
export const meridianTheme = `/* @theme meridian */
/* スライドのテーマ。今どこにいるかが分かる章立ての型を持つ。配置は下のクラスだけを使い、教材ごとに CSS は書かせない */

@import "default";

/* スライドは白地なので、アプリがダークモードでも、図などが使う色の変数を明るい地のものにする */
section {
  --background: oklch(1 0 0);
  --foreground: oklch(0 0 0 / 92%);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0 0 0 / 92%);
  --secondary: oklch(0 0 0 / 5%);
  --secondary-foreground: oklch(0 0 0 / 60%);
  --muted: oklch(0 0 0 / 3%);
  --muted-foreground: oklch(0 0 0 / 38%);
  --accent: oklch(0.55 0.15 250);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0 0 0 / 8%);
  --chart-1: oklch(0.646 0.222 41.116);
  --chart-2: oklch(0.6 0.118 184.704);
  --chart-3: oklch(0.398 0.07 227.392);
  --chart-4: oklch(0.828 0.189 84.429);
  --chart-5: oklch(0.769 0.188 70.08);
}
section {
  width: 1280px;
  height: 720px;
  padding: 56px 72px;
  font-family: "Hiragino Sans", "Noto Sans JP", "Yu Gothic", sans-serif;
  font-size: 28px;
  line-height: 1.6;
  color: #1f2328;
  background: #ffffff;
}

h1 {
  font-size: 44px;
  color: #1f2328;
}

h2 {
  font-size: 36px;
  border-bottom: 3px solid #2563eb;
  padding-bottom: 8px;
  margin-bottom: 24px;
  color: #1f2328;
}

h3 {
  font-size: 30px;
  color: #2563eb;
}

code {
  font-family: "SF Mono", Menlo, monospace;
  font-size: 0.9em;
}

pre {
  font-size: 20px;
  line-height: 1.45;
  white-space: pre;
}

/* アプリの CSS（Tailwind の初期化）がリストの印を消すので、スライドの中では付け直す */
ul {
  list-style: disc;
  padding-left: 1.2em;
}
ul ul {
  list-style: circle;
}
ol {
  list-style: decimal;
  padding-left: 1.4em;
}
table {
  font-size: 22px;
}

blockquote {
  border-left: 6px solid #93c5fd;
  color: #4b5563;
}

section::after {
  font-size: 16px;
  color: #9ca3af;
}

/* 今いる章（header の指定）を左上に小さく出す */
header {
  top: 20px;
  left: 72px;
  font-size: 17px;
  color: #2563eb;
  font-weight: 600;
}

/* 章の扉では、目次の中の今の章を太字で示す */
section.chapter {
  justify-content: center;
}

/* 扉の時点では、左上の今いる章はまだ前の章のままなので出さない */
section.chapter header {
  display: none;
}

section.chapter ol {
  color: #9ca3af;
}

section.chapter ol strong {
  color: #1f2328;
}

/* 章のまとめ */
section.summary {
  background: #f8fafc;
}

/* スライドの末尾の出典（強調だけの最後の段落）は小さく目立たなくする */
section > p:last-child > em:only-child {
  font-size: 17px;
  font-style: normal;
  color: #6b7280;
}

/* 表紙と、章の扉 */
section.lead {
  justify-content: center;
}

section.lead h1 {
  font-size: 56px;
}

/* 2 段組み。見出しより後の文章と箇条書きを 2 段に流す */
section.two-column > *:not(h1):not(h2) {
  column-count: 2;
  column-gap: 48px;
}

/* 文字の多いスライド */
section.dense {
  font-size: 23px;
}

/* コードが主役のスライド */
section.code pre {
  font-size: 17px;
}

/* 理解度の確認の問い */
section.question {
  background: #eff6ff;
}

/* 図（quri-figure）の置き場所。上下の文章と離す */
[data-quri-figure] {
  margin: 28px 0;
}

/* 白いスライドの上で図の枠が埋もれないよう、図の地を薄い灰色にする */
[data-quri-figure] figure {
  margin: 0;
  background: #f6f8fa;
  border-color: #c3cbd6;
}

/* スライドの箇条書きの書式が、図の中のリスト（手順の番号など）に及ばないようにする。標準テーマの「div > ol:not([type])」より強くする */
[data-quri-figure] figure ol:not([type]),
[data-quri-figure] figure ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

[data-quri-figure] li {
  margin: 0;
}

/* 図を画像として保存するボタンは、スライドでは出さない */
[data-quri-figure] figure button {
  display: none;
}
`
