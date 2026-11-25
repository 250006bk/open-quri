import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

// `?raw` は Vite が CSS の import を空文字列に潰して偽の Green になるため、ファイルを直接読む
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

// unlayered の宣言は詳細度と無関係に勝ち utility で上書きできなくなるが、jsdom は CSS を計算しないためソース上の所属で確かめる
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
    // レイヤーの優先順位は最初に登場した順で決まり、KaTeX が先だと components が preflight に負けて Markdown 表示が崩れる
    expect(css.indexOf("@import 'tailwindcss'")).toBeLessThan(
      css.indexOf("@import 'katex/dist/katex.min.css'")
    )
  })
})
