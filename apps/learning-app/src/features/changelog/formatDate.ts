import { toUiLocale, type Locale } from '@/stores/localeStore'

export function formatChangelogDate(value: string, locale: Locale) {
  const date = new Date(`${value}T00:00:00`)
  return new Intl.DateTimeFormat(toUiLocale(locale), {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(date)
}
