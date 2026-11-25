import type { Locale } from '@/stores/localeStore'

// 更新履歴は辞書ではなくリリースごとに TS で書く文章で、翻訳を書き足す運用にしないため ja / en 以外は en を出す
export type ChangelogLocale = 'ja' | 'en'

export function toChangelogLocale(uiLocale: Locale): ChangelogLocale {
  return uiLocale === 'ja' ? 'ja' : 'en'
}

export type LocalizedText = Record<ChangelogLocale, string>
