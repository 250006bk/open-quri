import { create } from 'zustand'

/** ISO 639-1 小文字 2 文字の言語コード (例: `ja` / `en` / `fr`)。 */
export type Locale = string

/**
 * `Locale` 型ガード (形式チェック)。純粋関数なので純 Node / MSW handler からも安全に
 * import できる。`@/lib/i18n` は本 module から re-export する。
 */
export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && /^[a-z]{2}$/.test(value)
}

/** 静的 UI ラベルの辞書を持つ言語。それ以外の言語は en 辞書にフォールバックする。 */
export type UiLocale = 'ja' | 'en'

/** 辞書がある言語はそのまま、無い言語は en に倒す。 */
export function toUiLocale(locale: Locale): UiLocale {
  return locale === 'ja' ? 'ja' : 'en'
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

/** 静的 UI ラベル用の言語 (辞書の無い言語は en)。`Record<UiLocale, …>` を引く箇所で使う。 */
export function useUiLocale(): UiLocale {
  return useLocaleStore((s) => toUiLocale(s.locale))
}
