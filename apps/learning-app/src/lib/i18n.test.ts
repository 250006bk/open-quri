import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import type { QueryClient, QueryKey } from '@tanstack/react-query'

import {
  applyLocale,
  formatDate,
  invalidateLocalizedReads,
  isLocale,
  resolveTopicName,
} from './i18n'
import { useLocaleStore } from '@/stores/localeStore'

describe('isLocale', () => {
  it('"ja" / "en" は true', () => {
    expect(isLocale('ja')).toBe(true)
    expect(isLocale('en')).toBe(true)
  })
  it('それ以外は false', () => {
    expect(isLocale('fr')).toBe(false)
    expect(isLocale('')).toBe(false)
    expect(isLocale(null)).toBe(false)
    expect(isLocale(undefined)).toBe(false)
    expect(isLocale(123)).toBe(false)
  })
})

describe('applyLocale', () => {
  beforeEach(() => {
    useLocaleStore.setState({ locale: 'ja' })
    document.documentElement.lang = ''
  })

  it('Zustand localeStore を更新する', () => {
    applyLocale('en')
    expect(useLocaleStore.getState().locale).toBe('en')
  })

  it('<html lang> を更新する', () => {
    applyLocale('en')
    expect(document.documentElement.lang).toBe('en')
  })

  it('ja に切り替えると <html lang> も ja になる', () => {
    document.documentElement.lang = 'en'
    applyLocale('ja')
    expect(document.documentElement.lang).toBe('ja')
  })
})

describe('formatDate', () => {
  const target = new Date('2026-04-30T00:00:00Z')

  it('locale=ja, style=long で「2026年4月30日」を含む', () => {
    expect(formatDate(target, 'ja', 'long')).toContain('2026年')
    expect(formatDate(target, 'ja', 'long')).toContain('4月30日')
  })

  it('locale=en, style=long で「April 30, 2026」を含む', () => {
    expect(formatDate(target, 'en', 'long')).toContain('April 30')
    expect(formatDate(target, 'en', 'long')).toContain('2026')
  })

  it('style 省略時は long として扱われる', () => {
    expect(formatDate(target, 'ja')).toContain('4月30日')
  })

  it('ISO 文字列を受け取れる', () => {
    expect(formatDate('2026-04-30T00:00:00Z', 'en')).toContain('April 30')
  })

  it('null / undefined は空文字を返す', () => {
    expect(formatDate(null, 'ja')).toBe('')
    expect(formatDate(undefined, 'ja')).toBe('')
  })

  it('不正な文字列は空文字を返す', () => {
    expect(formatDate('not-a-date', 'ja')).toBe('')
  })
})

describe('resolveTopicName', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('viewer locale に一致する名称を返す', () => {
    const names = [
      { locale: 'ja', name: '確率論' },
      { locale: 'en', name: 'Probability' },
    ]
    expect(resolveTopicName(names, 'ja')).toBe('確率論')
    expect(resolveTopicName(names, 'en')).toBe('Probability')
  })

  it('viewer locale が無い場合、他 locale の名称にフォールバックする', () => {
    const names = [{ locale: 'ja', name: '確率論' }]
    // en viewer だが en 行が無い → ja 行にフォールバック
    expect(resolveTopicName(names, 'en')).toBe('確率論')
  })

  it('ja viewer で en のみ存在する場合、en 名称にフォールバックする', () => {
    const names = [{ locale: 'en', name: 'Probability' }]
    expect(resolveTopicName(names, 'ja')).toBe('Probability')
  })

  it('全 locale が欠落している場合は null を返し console.warn を出力する', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveTopicName([], 'ja')).toBeNull()
    expect(warnSpy).toHaveBeenCalledOnce()
  })

  it('slug を渡すと、欠落警告にどのトピックかを含める', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveTopicName([], 'ja', 'orphan-topic')).toBeNull()
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('orphan-topic'))
  })

  it('空の names 配列かつ en viewer でも null を返す', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveTopicName([], 'en')).toBeNull()
  })
})

describe('invalidateLocalizedReads', () => {
  it('queryClient.invalidateQueries を一度だけ呼ぶ', () => {
    const invalidateQueries = vi.fn()
    invalidateLocalizedReads({ invalidateQueries } as unknown as QueryClient)
    expect(invalidateQueries).toHaveBeenCalledOnce()
  })

  it('predicate は設定 query を除外し、それ以外の受講生 read を invalidate する', () => {
    const invalidateQueries = vi.fn()
    invalidateLocalizedReads({ invalidateQueries } as unknown as QueryClient)

    const arg = invalidateQueries.mock.calls[0][0] as {
      predicate: (query: { queryKey: QueryKey }) => boolean
    }
    const predicate = arg.predicate

    // 設定 query は setQueryData 済みのため除外（false）
    expect(predicate({ queryKey: ['get', '/v1/users/me/settings'] })).toBe(false)

    // 受講生向け read は invalidate 対象（true）
    expect(predicate({ queryKey: ['get', '/v1/users/me/courses'] })).toBe(true)
    expect(
      predicate({
        queryKey: ['get', '/v1/courses/llm-2026s/lectures/lecture-01/quiz/questions'],
      })
    ).toBe(true)
    expect(predicate({ queryKey: ['get', '/v1/courses/llm-2026s/materials'] })).toBe(true)
  })
})
