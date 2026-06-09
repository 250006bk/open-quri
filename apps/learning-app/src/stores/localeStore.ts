import { create } from 'zustand'

export type Locale = 'ja' | 'en'

/**
 * `Locale` 型ガード。純粋関数なので純 Node / MSW handler からも安全に
 * import できる。`@/lib/i18n` は本 module から re-export する。
 */
export function isLocale(value: unknown): value is Locale {
  return value === 'ja' || value === 'en'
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
