import { translate } from '@/i18n/messages'
import { toUiLocale, type Locale } from '@/stores/localeStore'

/** 日付の書式は UI 辞書、曜日名は UI ラベルの言語の Intl から取る。例: ja `{ date: "4/15(水)", time: "10:00" }` */
export function formatScheduleParts(
  isoDate: string,
  locale: Locale = 'ja'
): { date: string; time: string } {
  const d = new Date(isoDate)
  const hours = d.getHours().toString().padStart(2, '0')
  const minutes = d.getMinutes().toString().padStart(2, '0')
  const weekday = new Intl.DateTimeFormat(toUiLocale(locale), { weekday: 'short' }).format(d)
  const date = translate(locale, 'common_date_month_day_weekday', {
    month: d.getMonth() + 1,
    day: d.getDate(),
    weekday,
  })
  return { date, time: `${hours}:${minutes}` }
}

/** 教材の最終更新日時。ブラウザのタイムゾーンに変換し、表示言語の書式で日付と時刻を分まで出す。例: ja `2026/12/06 14:30` */
export function formatRevisedAt(isoDate: string, locale: Locale): string {
  return new Intl.DateTimeFormat(toUiLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(isoDate))
}
