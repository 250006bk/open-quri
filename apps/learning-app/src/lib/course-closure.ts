/** closes_at は後から変更・解除されうるため、結果を保存せず描画のたびに現在時刻と比べる。 */
export function isCourseClosed(closesAt: string | null | undefined, now: Date): boolean {
  if (closesAt == null) return false
  return new Date(closesAt).getTime() <= now.getTime()
}
