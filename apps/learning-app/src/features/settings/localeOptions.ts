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
  // マスタに無いコードは Infinity (最後)。その同士は NaN になりコード昇順の比較に落ちる。
  const rank = (code: Locale) => masterIndex.get(code) ?? Infinity
  codes.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
  return codes.map((code) => ({ code, label: masterLabel.get(code) ?? code }))
}
