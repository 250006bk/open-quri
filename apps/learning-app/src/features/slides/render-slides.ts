import { Marp } from '@marp-team/marp-core'
import cjkFriendly from 'markdown-it-cjk-friendly'
import type { QuriFigure } from '@quri/contracts/figure'
import { parseQuriFigure } from '@/components/ui/chat-figure/parse-quri-figure'
import { meridianTheme } from './meridian-theme'

export type RenderedSlide = {
  /** marpit の section 1 枚分の HTML。図の場所は data-quri-figure（figures の番号）の空の要素にしてある */
  html: string
  figures: QuriFigure[]
  /** 形式に合わず描かなかった図の数（生成したスライドを直させるときに数える） */
  invalidFigureCount: number
}

/** Marp のスライド 1 枚の大きさ（Quri のテーマ） */
export const SLIDE_WIDTH = 1280
export const SLIDE_HEIGHT = 720

export type RenderedDeck = { css: string; slides: RenderedSlide[] }

function createMarp(): Marp {
  // 原稿の生の HTML は描かない（スライドはデータだけの形式で、Quri の画面の中にそのまま置くため）
  const marp = new Marp({ html: false, inlineSVG: false, math: 'katex' })
  // CommonMark の強調の規則では「**用語（英語）**を」のような日本語の太字が効かないので、CJK に合わせた規則にする
  marp.use(cjkFriendly)
  // テーマを書き忘れた原稿や、知らないテーマを指した原稿も、同じテーマで描く
  marp.themeSet.default = marp.themeSet.add(meridianTheme)
  return marp
}

/** Marp の原稿をスライドごとの HTML に分け、quri-figure のコードブロックを図の置き場所に置き換える。形式に合わない図はチャットと同じく出さない */
export function renderSlides(markdown: string): RenderedDeck {
  const { html, css } = createMarp().render(markdown)
  const container = document.createElement('div')
  container.innerHTML = html
  const slides = [...container.querySelectorAll<HTMLElement>('.marpit > section')].map(
    (section) => {
      const figures: QuriFigure[] = []
      let invalidFigureCount = 0
      for (const code of section.querySelectorAll('pre > code.language-quri-figure')) {
        const pre = code.parentElement as HTMLElement
        const figure = parseQuriFigure(code.textContent ?? '')
        if (!figure) {
          pre.remove()
          invalidFigureCount += 1
          continue
        }
        const slot = document.createElement('div')
        slot.dataset.quriFigure = String(figures.length)
        figures.push(figure)
        pre.replaceWith(slot)
      }
      return { html: section.outerHTML, figures, invalidFigureCount }
    }
  )
  return { css, slides }
}
