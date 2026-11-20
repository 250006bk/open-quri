import type { Locale } from '@/stores/localeStore'

// 更新履歴は辞書 (locales/<code>.json) でなくリリースごとに書く文章なので、翻訳を書き足さず ja 以外の UI 言語には en を出す
export type ChangelogLocale = 'ja' | 'en'

export function toChangelogLocale(uiLocale: Locale): ChangelogLocale {
  return uiLocale === 'ja' ? 'ja' : 'en'
}

export type LocalizedText = Record<ChangelogLocale, string>
