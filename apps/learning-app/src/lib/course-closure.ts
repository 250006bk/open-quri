/**
 * コースの提供が終了しているか。
 *
 * closes_at は予定時刻で後から変更・解除されうるため、サーバーの値を保存せず、
 * 描画のたびに現在時刻と比べて判定する。null / 未指定は終了予定なし。
 */
export function isCourseClosed(closesAt: string | null | undefined, now: Date): boolean {
  if (closesAt == null) return false
  return new Date(closesAt).getTime() <= now.getTime()
}
