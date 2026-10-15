import locales from '@quri/contracts/locales'

import { type Locale } from '@/stores/localeStore'

export interface LocaleOption {
  code: Locale
  label: string
}

// 言語マスタ上の位置。マスタに無いコードは後ろに回す。
const masterIndex = new Map(locales.map((entry, index) => [entry.code, index]))
const masterLabel = new Map(locales.map((entry) => [entry.code, entry.local_label]))

/**
 * 設定画面の言語選択肢を組み立てる。
 *
 * 候補は ja / en (静的 UI の辞書があり常に切替可能) ∪ available-locales ∪ 保存済みの現在値。
 * 並びは言語マスタ順で、マスタに無いコードはその後ろにコード昇順。表示名はマスタの
 * `local_label` で、マスタに無いコードはコードをそのまま表示する。
 */
export function buildLocaleOptions(
  availableLocales: readonly Locale[],
  currentLocale: Locale
): LocaleOption[] {
  const codes = [...new Set<Locale>(['ja', 'en', ...availableLocales, currentLocale])]
  codes.sort((a, b) => {
    const indexA = masterIndex.get(a)
    const indexB = masterIndex.get(b)
    if (indexA !== undefined && indexB !== undefined) return indexA - indexB
    if (indexA !== undefined) return -1
    if (indexB !== undefined) return 1
    return a < b ? -1 : a > b ? 1 : 0
  })
  return codes.map((code) => ({ code, label: masterLabel.get(code) ?? code }))
}
