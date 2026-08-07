/**
 * この環境で一括ダウンロードを提供できるかを返す。
 *
 * 一括ダウンロードは「1 件ずつ保存を起動する」を対象の件数だけ繰り返す実装だが、
 * タッチ主体のブラウザ（iOS / iPadOS Safari など）は **1 回のタップにつき保存は 1 回**しか
 * 認めず、2 件目以降を無言で捨てる。実機検証（2026-08-07 / iPhone Safari）でも
 * 4 件の一括に対して保存されたのは 1 件目だけだった。しかも保存の成否は JS から
 * 観測できないため、アプリ側は 4 件すべて成功したものとして完了表示を出してしまう。
 * 落ちていないのに「完了」と伝えるのが最も避けたい状態なので、提供できない環境では
 * 一括の導線そのものを出さない（カードごとの単体ダウンロードは 1 タップ 1 保存なので残す）。
 *
 * 「複数連続でダウンロードできるか」を直接判定する API は存在しないため、
 * タッチ主体かどうかを `navigator.maxTouchPoints` で代理判定する。
 *
 * - UA 判定にしない理由: iPadOS Safari は UA に `Macintosh` を含み、デスクトップと見分けられない。
 *   `maxTouchPoints` は iPad でも 5 を返すので取りこぼさない。
 * - `(pointer: coarse)` にしない理由: 外付けトラックパッド接続時の値が確認できておらず、
 *   誤って「提供できる」と判定すると上記の嘘の完了表示に直結する。
 * - タッチ対応の Windows ノートも「提供できない」側に倒れるが、失うのは一括という近道だけで
 *   カードごとのダウンロードは残る。誤判定の被害は左右で非対称なので、安全側に倒している。
 */
export function supportsBulkDownload(): boolean {
  const maxTouchPoints = typeof navigator === 'undefined' ? 0 : navigator.maxTouchPoints
  // 値を持たない環境（SSR / 一部のテスト環境）は非タッチとみなす
  return !(typeof maxTouchPoints === 'number' && maxTouchPoints > 0)
}
