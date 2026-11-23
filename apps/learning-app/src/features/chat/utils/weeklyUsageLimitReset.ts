// サーバーはリセット時刻を送らないため、バックエンドの週境界（月曜 00:00 UTC）をミラーして算出する

import { toUiLocale, type Locale } from '@/stores/localeStore'

/** now 以降で最初に訪れる月曜 00:00 UTC を返す */
export function nextWeeklyUsageLimitResetAt(now: Date): Date {
  const resetDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const daysUntilNextMonday = (8 - resetDate.getUTCDay()) % 7 || 7
  resetDate.setUTCDate(resetDate.getUTCDate() + daysUntilNextMonday)
  return resetDate
}

/** リセット時刻を viewer のローカル時刻・ロケールで表示用に整形する（金額・残り通数は含めない） */
export function formatWeeklyUsageLimitResetTime(resetAt: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(toUiLocale(locale), {
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(resetAt)
}
