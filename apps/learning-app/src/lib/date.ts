import { translate } from '@/i18n/messages'
import { toUiLocale, type Locale } from '@/stores/localeStore'

/**
 * ISO 日時文字列から日付と時間を分離してフォーマットする。
 *
 * 日付の書式 (パターン) は UI 辞書から、曜日名は UI ラベルの言語 (辞書の無い言語は en) の
 * Intl から取得する。時間は常に `HH:mm`。
 * 例: ja `{ date: "4/15(水)", time: "10:00" }` / en `{ date: "4/15 (Wed)", time: "10:00" }`
 */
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
