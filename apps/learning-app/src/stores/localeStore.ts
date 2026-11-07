import { create } from 'zustand'
import locales from '@quri/contracts/locales'

import { toUiLocale } from '@/i18n/dictionaries'

// 辞書の有無は辞書登録簿が持つ。既存の import 先を変えないよう再公開する。
export { toUiLocale }

/** 言語マスタにない locale は左から右として扱う。 */
export function getLocaleDirection(locale: string): 'ltr' | 'rtl' {
  return locales.find((entry) => entry.code === locale)?.direction ?? 'ltr'
}

/** ISO 639-1 小文字 2 文字の言語コード (例: `ja` / `en` / `fr`)。 */
export type Locale = string

/**
 * `Locale` 型ガード (形式チェック)。`@/lib/i18n` は本 module から re-export する。
 * 本 module は辞書登録簿 (`import.meta.glob`) を import するため、Vite / Vitest 環境
 * (アプリ・Storybook・MSW handler・テスト) からのみ import できる。
 */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && /^[a-z]{2}$/.test(value)
}

interface LocaleState {
  locale: Locale
  setLocale: (locale: Locale) => void
}

/**
 * 現在表示中のロケールを React コンポーネントから読むための store。
 *
 * 真実値は DB の `user_settings.display_locale`。本 store は永続化しない:
 * 別端末ログイン時に localStorage キャッシュが DB 値と乖離するのを防ぐため、
 * 起動時に GET /v1/users/me/settings の応答を applyLocale 経由で反映する。
 */
export const useLocaleStore = create<LocaleState>()((set) => ({
  locale: 'ja',
  setLocale: (locale) => set({ locale }),
}))

/** 静的 UI ラベル用の言語 (辞書の無い言語は en)。 */
export function useUiLocale(): Locale {
  return useLocaleStore((s) => toUiLocale(s.locale))
}
