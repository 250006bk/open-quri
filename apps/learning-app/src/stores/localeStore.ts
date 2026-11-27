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

/** この module は `import.meta.glob` の辞書登録簿を import するため、Vite / Vitest 環境からしか使えない。 */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && /^[a-z]{2}$/.test(value)
}

interface LocaleState {
  locale: Locale
  setLocale: (locale: Locale) => void
}

/** 別端末で DB の display_locale と食い違わないよう永続化せず、起動時に設定の応答を反映する。 */
export const useLocaleStore = create<LocaleState>()((set) => ({
  locale: 'ja',
  setLocale: (locale) => set({ locale }),
}))

/** 静的 UI ラベル用の言語 (辞書の無い言語は en)。 */
export function useUiLocale(): Locale {
  return useLocaleStore((s) => toUiLocale(s.locale))
}
