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

/**
 * 設定画面の言語選択肢を組み立てる。
 *
 * 候補は静的 UI の辞書がある言語 (常に切替可能) ∪ available-locales ∪ 保存済みの現在値。
 * 並びは言語マスタ順で、マスタに無いコードはその後ろにコード昇順。表示名はマスタの
 * `local_label` で、マスタに無いコードはコードをそのまま表示する。
 * 第 3 引数でマスタと辞書の一覧を差し替えられる (テストで実データに依存しないため)。
 */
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
