import type { Locale } from '@/stores/localeStore'

export function formatChangelogDate(value: string, locale: Locale) {
  const date = new Date(`${value}T00:00:00`)
  return new Intl.DateTimeFormat(locale === 'ja' ? 'ja-JP' : 'en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}
