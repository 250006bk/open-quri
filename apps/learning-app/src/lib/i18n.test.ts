import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { QueryClient } from '@tanstack/react-query'

import {
  applyLocale,
  formatDate,
  invalidateLocalizedReads,
  isLocale,
  resolveTopicName,
} from './i18n'
import { useLocaleStore } from '@/stores/localeStore'

describe('isLocale', () => {
  it('ISO 639-1 小文字 2 文字なら ja / en 以外も true', () => {
    expect(isLocale('ja')).toBe(true)
    expect(isLocale('en')).toBe(true)
    expect(isLocale('fr')).toBe(true)
  })
  it('2 文字小文字の形式でなければ false', () => {
    expect(isLocale('fr-FR')).toBe(false)
    expect(isLocale('FR')).toBe(false)
    expect(isLocale('f')).toBe(false)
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

  it('辞書の無い locale (fr) は store には fr を渡し <html lang> は UI ラベル言語の en になる', () => {
    applyLocale('fr')
    expect(useLocaleStore.getState().locale).toBe('fr')
    expect(document.documentElement.lang).toBe('en')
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

  it('辞書が無い言語 (fr) でも Intl のその言語の書式になる', () => {
    expect(formatDate(target, 'fr', 'long')).toBe('30 avril 2026')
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

  it('辞書の無い locale の viewer は配列順に依らず en 名称を返す', () => {
    const names = [
      { locale: 'ja', name: '確率論' },
      { locale: 'en', name: 'Probability' },
    ]
    expect(resolveTopicName(names, 'fr')).toBe('Probability')
  })

  it('辞書の無い locale の viewer で ja のみ存在する場合、ja 名称にフォールバックする', () => {
    const names = [{ locale: 'ja', name: '確率論' }]
    expect(resolveTopicName(names, 'fr')).toBe('確率論')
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
  const settingsKey = ['get', '/v1/users/me/settings']
  const materialKey = [
    'get',
    '/v1/materials/{material_id}',
    { params: { path: { material_id: 'm1' } } },
  ]
  const courseMaterialsKey = ['get', '/v1/courses/{course_slug}/materials', { params: {} }]
  const lectureMaterialsKey = [
    'get',
    '/v1/courses/{course_slug}/lectures/{lecture_slug}/materials',
    { params: {} },
  ]
  const threadsKey = ['get', '/v1/threads', { params: {} }]

  function seededClient() {
    const client = new QueryClient()
    for (const key of [
      settingsKey,
      materialKey,
      courseMaterialsKey,
      lectureMaterialsKey,
      threadsKey,
    ]) {
      client.setQueryData(key, { cached: 'old-locale' })
    }
    return client
  }

  it('設定 query は setQueryData 済みのため invalidate しない', () => {
    const client = seededClient()

    invalidateLocalizedReads(client)

    expect(client.getQueryState(settingsKey)?.isInvalidated).toBe(false)
  })

  it('ドキュメントが決まる教材の読み取りは、旧言語のキャッシュを残さず捨てる', () => {
    const client = seededClient()

    invalidateLocalizedReads(client)

    // invalidate だけだと再取得が終わるまで旧言語の版が表示され続ける
    expect(client.getQueryData(materialKey)).toBeUndefined()
    expect(client.getQueryData(courseMaterialsKey)).toBeUndefined()
    expect(client.getQueryData(lectureMaterialsKey)).toBeUndefined()
  })

  it('それ以外の受講生向け read は invalidate して再取得させる', () => {
    const client = seededClient()

    invalidateLocalizedReads(client)

    expect(client.getQueryState(threadsKey)?.isInvalidated).toBe(true)
  })
})
