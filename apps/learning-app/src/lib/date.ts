import { toUiLocale, type Locale } from '@/stores/localeStore'

const JA_WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'] as const
const EN_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const

/**
 * ISO 日時文字列から日付と時間を分離してフォーマットする。
 *
 * - `locale === 'ja'`: `{ date: "4/15(火)", time: "10:00" }`
 * - それ以外 (`en` および辞書の無い言語): `{ date: "4/15 (Tue)", time: "10:00" }`
 */
export function formatScheduleParts(
  isoDate: string,
  locale: Locale = 'ja'
): { date: string; time: string } {
  const d = new Date(isoDate)
  const month = d.getMonth() + 1
  const day = d.getDate()
  const hours = d.getHours().toString().padStart(2, '0')
  const minutes = d.getMinutes().toString().padStart(2, '0')
  if (toUiLocale(locale) !== 'ja') {
    const weekday = EN_WEEKDAYS[d.getDay()]
    return { date: `${month}/${day} (${weekday})`, time: `${hours}:${minutes}` }
  }
  const weekday = JA_WEEKDAYS[d.getDay()]
  return { date: `${month}/${day}(${weekday})`, time: `${hours}:${minutes}` }
}
