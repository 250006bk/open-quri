import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * `.chat-markdown` のカスケードレイヤー所属を守るテスト。
 *
 * CSS のカスケードレイヤーでは、レイヤーに属さない (unlayered) 宣言が
 * レイヤー内の宣言に**詳細度と無関係に**常に勝つ。
 * `.chat-markdown` は `font-size` / `line-height` を持つため、これがレイヤー外にあると
 * Tailwind の utility (`@layer utilities` に出力される) では二度と上書きできなくなる。
 *
 * jsdom は CSS を計算しないのでこの優先順位は実行時アサーションでは検証できない。
 * レイヤー所属こそが優先順位を決める唯一の要因なので、ソース上の所属を不変条件として固定する。
 *
 * 読み込みに `?raw` を使わないこと: Vite は CSS の import を空文字列に潰すため、
 * ファイルを一度も読まないまま全アサーションが通る (偽の Green になる)。
 *
 * 限界: このテストはソースの文字列しか見ない。`@import ... layer()` を実際に展開する側
 * (Vite / Lightning CSS) の挙動が変わって表示が壊れてもここは緑のままなので、
 * その範囲は実ブラウザでの computed style 実測 (PR 本文に記録) が担う。
 */
const css = readFileSync(join(import.meta.dirname, 'index.css'), 'utf-8').replace(
  /\/\*[\s\S]*?\*\//g,
  ''
)
const chatMarkdownSource = readFileSync(
  join(import.meta.dirname, 'components/ui/chat-markdown.tsx'),
  'utf-8'
)

/** `@layer <name> { ... }` のブロック全体 (ヘッダを含む) を返す */
function layerBlock(source: string, layer: string): string {
  const header = new RegExp(String.raw`@layer\s+${layer}\s*\{`).exec(source)
  if (!header) throw new Error(`@layer ${layer} が index.css に存在しない`)

  const bodyStart = header.index + header[0].length
  let depth = 1
  for (let i = bodyStart; i < source.length; i++) {
    if (source[i] === '{') depth++
    else if (source[i] === '}' && --depth === 0) return source.slice(header.index, i + 1)
  }
  throw new Error(`@layer ${layer} が閉じていない`)
}

describe('index.css のカスケードレイヤー', () => {
  it('index.css を実際に読み込めている', () => {
    // 読み込みが空でも他のアサーションは通ってしまうため、中身の存在自体を先に固定する
    expect(css).toContain("@import 'tailwindcss'")
  })

  it('.chat-markdown のルールはすべて @layer components の中にある', () => {
    const outsideComponents = css.replace(layerBlock(css, 'components'), '')
    const leaked = [...outsideComponents.matchAll(/^[^{}]*\.chat-markdown[^{]*\{/gm)].map((match) =>
      match[0].replace(/\s+/g, ' ').trim()
    )

    expect(leaked).toEqual([])
  })

  it('@layer components の中に .chat-markdown のルールが存在する', () => {
    expect(layerBlock(css, 'components')).toMatch(/\.chat-markdown\s*\{/)
  })

  it('KaTeX の CSS も components レイヤーに読み込む', () => {
    expect(css).toContain("@import 'katex/dist/katex.min.css' layer(components)")
    expect(chatMarkdownSource).not.toContain("import 'katex/dist/katex.min.css'")
  })

  it("@import 'tailwindcss' が KaTeX の @import より先にある", () => {
    // レイヤーの優先順位は「最初に登場した順」で決まる。KaTeX の @import が上に移ると
    // components が先頭のレイヤーになって base (preflight) より弱くなり、
    // list-style / margin / 見出しの font-size が preflight に負けて Markdown 表示が崩れる。
    expect(css.indexOf("@import 'tailwindcss'")).toBeLessThan(
      css.indexOf("@import 'katex/dist/katex.min.css'")
    )
  })
})
