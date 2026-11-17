/** 図の中のラベルを、線やほかのラベルに重ならない位置に置くための判定。 */

/** ラベルが占める箱。x と y は左上。 */
export type Box = Readonly<{ x: number; y: number; w: number; h: number }>
/** 線分 [x1, y1, x2, y2]。 */
export type LineSegment = readonly [number, number, number, number]

/** 線分に沿って調べる点の数。ラベルの大きさに比べて十分に細かくする。 */
const SAMPLES_PER_SEGMENT = 50

export function boxesOverlap(a: Box, b: Box): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
}

/** 線分が箱（と周りの margin）を通るか。 */
export function boxHitsSegment(box: Box, [x1, y1, x2, y2]: LineSegment, margin = 2): boolean {
  for (let k = 0; k <= SAMPLES_PER_SEGMENT; k++) {
    const x = x1 + ((x2 - x1) * k) / SAMPLES_PER_SEGMENT
    const y = y1 + ((y2 - y1) * k) / SAMPLES_PER_SEGMENT
    if (
      x > box.x - margin &&
      x < box.x + box.w + margin &&
      y > box.y - margin &&
      y < box.y + box.h + margin
    ) {
      return true
    }
  }
  return false
}
