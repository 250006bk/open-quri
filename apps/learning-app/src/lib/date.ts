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

/** 教材の最終更新日時を日付と時刻に分けて返す。区切り文字（en の「,」など）は date 側に付く。例: en `{ date: 'Dec 6, 2026,', time: '2:30 PM' }` */
export function formatRevisedAtParts(
  isoDate: string,
  locale: Locale
): { date: string; time: string } {
  const parts = new Intl.DateTimeFormat(toUiLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).formatToParts(new Date(isoDate))
  // 辞書のある 6 言語はどれも日付が先・時刻が後なので、最初の時刻の部品で分ける
  const timeStart = parts.findIndex((part) => part.type === 'hour' || part.type === 'dayPeriod')
  const join = (items: Intl.DateTimeFormatPart[]) => items.map((part) => part.value).join('')
  return {
    date: join(parts.slice(0, timeStart)).trimEnd(),
    time: join(parts.slice(timeStart)),
  }
}
