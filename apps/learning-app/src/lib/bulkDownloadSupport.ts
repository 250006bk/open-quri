/**
 * この環境で一括ダウンロードを提供できるかを返す。
 *
 * タッチ主体のブラウザ（iOS / iPadOS Safari など）は 1 回のタップにつき保存を 1 回しか
 * 認めず、2 件目以降を無言で捨てる。保存の成否は JS から観測できないため、そのまま
 * 一括を出すと捨てられた資料まで成功として表示してしまう。
 *
 * 複数保存の可否を直接判定する API は無いため `navigator.maxTouchPoints` を代理に使う
 * （iPadOS Safari は UA に `Macintosh` を含むため UA では見分けられない）。
 */
export function supportsBulkDownload(): boolean {
  const maxTouchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints
  // 値を持たない環境（SSR / 一部のテスト環境）は非タッチとみなす
  return !(typeof maxTouchPoints === 'number' && maxTouchPoints > 0)
}
