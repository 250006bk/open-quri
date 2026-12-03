import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { setupServer } from 'msw/node'

import {
  resetUserSettingsState,
  resolveLocalized,
  resolveLocalizedSelection,
  setCurrentLocale,
  usersHandlers,
} from './users'

const server = setupServer(...usersHandlers)

beforeAll(() => server.listen())
afterEach(() => {
  server.resetHandlers()
  resetUserSettingsState()
})
afterAll(() => server.close())

describe('resolveLocalized', () => {
  beforeEach(() => {
    // currentLocale を 'ja' に戻す
    resetUserSettingsState()
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('viewer locale (ja) の値を返す', () => {
    expect(resolveLocalized({ ja: '確率論', en: 'Probability' })).toBe('確率論')
  })

  it('選択した本文と同じ翻訳行の locale を返す', () => {
    setCurrentLocale('ar')
    expect(resolveLocalizedSelection({ ja: '日本語', en: 'English', ar: 'Quri بالعربية' })).toEqual(
      { text: 'Quri بالعربية', locale: 'ar' }
    )
  })

  it('翻訳がないとき locale を捏造せず空本文と未指定 locale を返す', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveLocalizedSelection({})).toEqual({ text: '' })
    expect(warnSpy).toHaveBeenCalledOnce()
  })

  it('viewer locale (en) の値を返す', () => {
    setCurrentLocale('en')
    expect(resolveLocalized({ ja: '確率論', en: 'Probability' })).toBe('Probability')
  })

  it('viewer locale が欠落していれば他 locale にフォールバックする', () => {
    setCurrentLocale('en')
    // en viewer だが en が無い → ja にフォールバック
    expect(resolveLocalized({ ja: '確率論' })).toBe('確率論')
  })

  it('viewer locale (fr) の値が無ければ en → ja の順にフォールバックする', () => {
    setCurrentLocale('fr')
    expect(resolveLocalized({ ja: '確率論', en: 'Probability' })).toBe('Probability')
    expect(resolveLocalized({ ja: '確率論' })).toBe('確率論')
  })

  it('両 locale とも欠落した場合は空文字を返し console.warn を出力する', () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(resolveLocalized({})).toBe('')
    expect(warnSpy).toHaveBeenCalledOnce()
  })
})

describe('ユーザー設定ハンドラー', () => {
  it('アラビア語を利用可能言語として返し、設定後の表示言語を返す', async () => {
    const availableResponse = await fetch('/v1/users/me/available-locales')
    expect(await availableResponse.json()).toEqual({ locales: ['ar', 'en', 'ja'] })

    const updateResponse = await fetch('/v1/users/me/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_locale: 'ar' }),
    })
    expect(updateResponse.status).toBe(204)

    const settingsResponse = await fetch('/v1/users/me/settings')
    expect(await settingsResponse.json()).toEqual({ display_locale: 'ar' })
  })
})
