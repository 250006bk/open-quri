import { getLocaleDirection } from '@/stores/localeStore'

/** コンテンツの実際の翻訳 locale に応じた HTML 言語・方向属性を返す。 */
export function getContentLocaleAttributes(locale?: string | null): {
  lang: string
  dir: 'ltr' | 'rtl' | 'auto'
} {
  if (!locale) return { lang: '', dir: 'auto' }
  return { lang: locale, dir: getLocaleDirection(locale) }
}
