import { http, HttpResponse } from 'msw'

import { isLocale, type Locale } from '@/stores/localeStore'

let currentLocale: Locale = 'ja'
const DEFAULT_AVAILABLE_LOCALES = ['ar', 'en', 'ja']
let availableLocales: string[] = DEFAULT_AVAILABLE_LOCALES

/** テスト用: インメモリ state をリセット */
export function resetUserSettingsState() {
  currentLocale = 'ja'
  availableLocales = DEFAULT_AVAILABLE_LOCALES
}

/**
 * content handler (materials / quiz) が現在の表示 locale を読むための getter。
 *
 * source は PATCH コミット連動の `currentLocale` (実 backend の
 * `user_settings.display_locale` 解決と同じ commit ベース意味論)。Zustand を
 * 直読みしないのは、楽観タイミングで content が新 locale 化すると onSuccess
 * invalidate のタイミング検証が無意味化するため。
 */
export function getCurrentLocale(): Locale {
  return currentLocale
}

/**
 * Storybook decorator 連動用の setter。
 *
 * toolbar の `globals.locale` は `applyLocale` (Zustand + `<html lang>`) しか
 * 駆動しないため、decorator から本 setter も呼んで MSW の `currentLocale` を
 * 一致駆動する。これで toolbar 切替が MSW 経由の title / 問題本文にも反映される。
 */
export function setCurrentLocale(locale: Locale): void {
  currentLocale = locale
}

/** content handler の翻訳本文。副言語は未登録があり得る。 */
export type Localized = Partial<Record<string, string>>

/** 選択された本文と言語。本文が欠落した場合、locale は補わない。 */
export type LocalizedSelection = { text: string; locale?: Locale }

/** テスト / Storybook 用: available-locales の応答を差し替える (実 backend 同様コード昇順で渡す) */
export function setAvailableLocales(locales: string[]): void {
  availableLocales = locales
}

/**
 * 両言語持ちの値を `getCurrentLocale()` に応じて解決する。解決順は
 * 表示言語 → en → ja。実 backend の 表示言語 → en → 主言語 に相当し
 * (mock の主言語は ja)、単一値で返す。
 *
 * 全て欠落した場合は ops コンソールに警告を出してから空文字を返す。
 * 返り値は API レスポンスの必須 string フィールド (title / question_text) に
 * 入るため `resolveTopicName` のように null へは倒さず、observability だけ
 * 揃える（黙って空タイトルを描画させない）。
 */
export function resolveLocalizedSelection(values: Localized): LocalizedSelection {
  const candidates = [getCurrentLocale(), 'en', 'ja']
  for (const locale of candidates) {
    const text = values[locale]
    if (text != null) return { text, locale }
  }
  console.warn('[resolveLocalized] 全 locale で値が欠落しています')
  return { text: '' }
}

/** 既存 handler 向けに本文だけを返す。 */
export function resolveLocalized(values: Localized): string {
  return resolveLocalizedSelection(values).text
}

/** テスト用固定値。実 backend の `users.external_id` (uuid) に相当する。 */
export const mockUserExternalId = '11111111-1111-4111-8111-111111111111'

export const usersHandlers = [
  http.put('/v1/users/me', () => {
    return HttpResponse.json({ external_id: mockUserExternalId }, { status: 200 })
  }),

  http.get('/v1/users/me/settings', () => {
    return HttpResponse.json({ display_locale: currentLocale })
  }),

  http.get('/v1/users/me/available-locales', () => {
    return HttpResponse.json({ locales: availableLocales })
  }),

  http.patch('/v1/users/me/settings', async ({ request }) => {
    const url = new URL(request.url)
    const errorMode = url.searchParams.get('error')
    if (errorMode === 'unsupported') {
      return HttpResponse.json({ detail: 'unsupported locale' }, { status: 422 })
    }
    if (errorMode === 'server') {
      return HttpResponse.json({ detail: 'server error' }, { status: 503 })
    }
    if (errorMode === 'network') {
      return HttpResponse.error()
    }
    const body = (await request.json()) as { display_locale?: unknown }
    if (!isLocale(body.display_locale)) {
      return HttpResponse.json({ detail: 'unsupported locale' }, { status: 422 })
    }
    currentLocale = body.display_locale
    return new HttpResponse(null, { status: 204 })
  }),
]
