import jaMessages from '@/i18n/locales/ja.json'
import enMessages from '@/i18n/locales/en.json'
import { toUiLocale, useLocaleStore, type UiLocale } from '@/stores/localeStore'

type MessageDict = typeof jaMessages
export type MessageKey = keyof MessageDict
export type MessageParams = Record<string, string | number>

// satisfies で ja / en のキー揃え漏れと typo を型エラー化する。
const messages = {
  ja: jaMessages,
  en: enMessages,
} as const satisfies Record<UiLocale, MessageDict>

/**
 * テンプレート文字列内の `{name}` プレースホルダを params の値で置換する。
 * 未提供のキーは `{name}` のまま残し、開発時に未バインドを発見しやすくする。
 */
function interpolate(template: string, params?: MessageParams): string {
  if (!params) return template
  return template.replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match
  )
}

/**
 * 現在 locale の翻訳文字列を返す module-level 関数。
 *
 * 呼び出しごとに `useLocaleStore.getState()` を評価するため、呼び出し時点での
 * locale が反映される。React 再 render は AppShell の `<div key={locale}>` で
 * 全 sub-tree を re-mount することで保証している (個別 component の subscribe は不要)。
 */
export function t(key: MessageKey, params?: MessageParams): string {
  const locale = useLocaleStore.getState().locale
  // 辞書が無い言語 (fr 等) は en 辞書にフォールバックする。
  return interpolate(messages[toUiLocale(locale)][key], params)
}
