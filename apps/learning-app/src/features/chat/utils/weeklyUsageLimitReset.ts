/**
 * 週次利用上限のリセット時刻（次の月曜 00:00 UTC）を導出・表示用に整形する純関数群。
 * バックエンドの週境界判定（月曜00:00 UTC〜翌月曜00:00 UTC未満、matsuolab/quri#1639）を
 * フロントエンドでミラーする。サーバーはリセット時刻を SSE/HTTP エラーで送らないため
 * （固定境界のためクライアント側で算出する設計）、`now` のみから導出する。
 */

import type { Locale } from '@/stores/localeStore'

/** now 以降で最初に訪れる月曜 00:00 UTC を返す */
export function nextWeeklyUsageLimitResetAt(now: Date): Date {
  const resetDate = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const daysUntilNextMonday = (8 - resetDate.getUTCDay()) % 7 || 7
  resetDate.setUTCDate(resetDate.getUTCDate() + daysUntilNextMonday)
  return resetDate
}

/** リセット時刻を viewer のローカル時刻・ロケールで表示用に整形する（金額・残り通数は含めない） */
export function formatWeeklyUsageLimitResetTime(resetAt: Date, locale: Locale): string {
  return new Intl.DateTimeFormat(locale === 'ja' ? 'ja-JP' : 'en-US', {
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(resetAt)
}
