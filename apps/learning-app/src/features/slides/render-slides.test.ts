import { describe, expect, it } from 'vitest'
import { renderSlides } from './render-slides'

// テーマの見出しの下線の色（Marp の標準テーマにはない）
const MERIDIAN_ACCENT = '#2563eb'

describe('renderSlides のテーマ', () => {
  it('meridian を指した原稿を、そのテーマで描く', () => {
    expect(renderSlides('---\nmarp: true\ntheme: meridian\n---\n\n## 一枚目\n').css).toContain(
      MERIDIAN_ACCENT
    )
  })

  it('テーマを書いていない原稿や、知らないテーマを指した原稿も、meridian で描く', () => {
    expect(renderSlides('---\nmarp: true\n---\n\n## 一枚目\n').css).toContain(MERIDIAN_ACCENT)
    expect(renderSlides('---\nmarp: true\ntheme: quri\n---\n\n## 一枚目\n').css).toContain(
      MERIDIAN_ACCENT
    )
  })
})
