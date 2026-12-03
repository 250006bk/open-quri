import { describe, expect, it } from 'vitest'
import { getContentLocaleAttributes } from './content-locale'

describe('コンテンツの locale 属性', () => {
  it('翻訳 locale から本文の言語と方向を返す', () => {
    expect(getContentLocaleAttributes('ar')).toEqual({ lang: 'ar', dir: 'rtl' })
    expect(getContentLocaleAttributes('en')).toEqual({ lang: 'en', dir: 'ltr' })
  })

  it('locale が不明な旧 API の本文は自動方向判定にする', () => {
    expect(getContentLocaleAttributes()).toEqual({ lang: '', dir: 'auto' })
  })
})
