import { useMemo } from 'react'
import { resolveMessage, type MessageKey } from '@/i18n/dictionaries'
import { useLocaleStore, useUiLocale, type Locale } from '@/stores/localeStore'

export type { MessageKey } from '@/i18n/dictionaries'
export type MessageParams = Record<string, string | number>

/** React render 用の翻訳関数。表示 locale を購読し、変更時に同じ subtree を再描画する。 */
export function useTranslation(): (key: MessageKey, params?: MessageParams) => string {
  const locale = useUiLocale()
  return useMemo(() => (key, params) => translate(locale, key, params), [locale])
}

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
 * 呼び出しごとに `useLocaleStore.getState()` を評価する。React の render 内では
 * locale 購読を行う `useTranslation()` を使う。
 */
export function t(key: MessageKey, params?: MessageParams): string {
  return translate(useLocaleStore.getState().locale, key, params)
}

/**
 * 指定 locale の翻訳文字列を返す。
 *
 * `t()` は store の locale を読むが、`translate()` は locale を引数で受け取る
 * 純粋関数 (`formatScheduleParts` など) から使う。
 */
export function translate(locale: Locale, key: MessageKey, params?: MessageParams): string {
  // 辞書が無い言語、辞書にキーが無い場合は en 辞書にフォールバックする。
  return interpolate(resolveMessage(locale, key), params)
}
