import locales from '@quri/contracts/locales'
import type { LocaleMasterEntry } from '@quri/contracts/locales'

import { UI_LOCALES } from '@/i18n/dictionaries'
import { type Locale } from '@/stores/localeStore'

export interface LocaleOption {
  code: Locale
  label: string
}

interface LocaleOptionsSource {
  /** 言語マスタ。省略時は実マスタ */
  master?: readonly LocaleMasterEntry[]
  /** 静的 UI の辞書がある言語。省略時は実辞書の一覧 */
  uiLocales?: readonly Locale[]
}

/** 辞書のある言語 ∪ available-locales ∪ 保存済みの値を言語マスタ順に並べ、マスタに無いコードはコード昇順で後ろに置く */
export function buildLocaleOptions(
  availableLocales: readonly Locale[],
  currentLocale: Locale,
  { master = locales, uiLocales = UI_LOCALES }: LocaleOptionsSource = {}
): LocaleOption[] {
  const masterIndex = new Map(master.map((entry, index) => [entry.code, index]))
  const masterLabel = new Map(master.map((entry) => [entry.code, entry.local_label]))
  const codes = [...new Set<Locale>([...uiLocales, ...availableLocales, currentLocale])]
  // マスタに無いコードは Infinity (最後)。その同士は NaN になりコード昇順の比較に落ちる。
  const rank = (code: Locale) => masterIndex.get(code) ?? Infinity
  codes.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b))
  return codes.map((code) => ({ code, label: masterLabel.get(code) ?? code }))
}
