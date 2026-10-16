import locales from '@quri/contracts/locales'

import type jaMessages from '@/i18n/locales/ja.json'

/** 辞書のキー集合は ja を基準とする。 */
export type MessageDict = typeof jaMessages
export type MessageKey = keyof MessageDict

/** ja / en 以外の辞書は一部のキーだけでもよい (無いキーは en にフォールバックする)。 */
type PartialDict = Partial<MessageDict>

const FALLBACK_LOCALE = 'en'

function isPartialDict(value: unknown): value is PartialDict {
  return (
    typeof value === 'object' &&
    value !== null &&
    Object.values(value).every((v) => typeof v === 'string')
  )
}

/**
 * 辞書の登録簿を組み立てる純粋関数。`modules` はファイル名 (`./locales/fr.json` 等) → 辞書の map。
 * 実体は `import.meta.glob` の結果を渡し、テストでは偽の map を渡して挙動を検証する。
 */
export function buildDictionaries(modules: Record<string, unknown>) {
  const dictionaries = new Map<string, PartialDict>()
  for (const [path, mod] of Object.entries(modules)) {
    // 正規表現を使わず、末尾 `.json` を外した最後のパス要素を言語コードとする
    if (!path.endsWith('.json')) continue
    const code = path.slice(path.lastIndexOf('/') + 1, -'.json'.length)
    if (code === '') continue
    if (!isPartialDict(mod)) throw new Error(`${path} は文字列値のみの辞書ではありません`)
    dictionaries.set(code, mod)
  }

  // 言語マスタ順、マスタに無いコードはその後ろにコード昇順
  const masterCodes = locales.map((entry) => entry.code)
  const uiLocales = [
    ...masterCodes.filter((code) => dictionaries.has(code)),
    ...[...dictionaries.keys()]
      .filter((code) => !masterCodes.includes(code))
      .sort((a, b) => a.localeCompare(b)),
  ]

  const hasUiDictionary = (code: string) => dictionaries.has(code)

  /** 辞書がある言語はそのまま、無い言語は en に倒す。 */
  const toUiLocale = (locale: string) => (hasUiDictionary(locale) ? locale : FALLBACK_LOCALE)

  /** 言語の辞書を引き、キーが無ければ en の辞書を引く。どちらにも無ければキー自体を返す。 */
  const resolveMessage = (locale: string, key: MessageKey) =>
    dictionaries.get(toUiLocale(locale))?.[key] ?? dictionaries.get(FALLBACK_LOCALE)?.[key] ?? key

  return { dictionaries, uiLocales, hasUiDictionary, toUiLocale, resolveMessage }
}

// ファイル名 (拡張子除く) が言語コード。辞書を足すときは locales/<code>.json を置くだけでよい。
const registry = buildDictionaries(
  import.meta.glob('./locales/*.json', { eager: true, import: 'default' })
)

export const dictionaries = registry.dictionaries
export const UI_LOCALES: readonly string[] = registry.uiLocales
export const hasUiDictionary = registry.hasUiDictionary
export const toUiLocale = registry.toUiLocale
export const resolveMessage = registry.resolveMessage
