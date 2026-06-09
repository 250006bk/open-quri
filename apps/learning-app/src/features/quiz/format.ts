/**
 * デジタル時計形式 (例: "0:35", "1:05") — ResultSummary の合計時間表示用
 */
export function formatTimeClock(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * 日本語表記 (例: "35秒", "1分30秒") — AnswerReviewCard の応答時間表示用
 */
export function formatTimeDuration(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  if (minutes > 0) return `${minutes}分${seconds}秒`
  return `${seconds}秒`
}
