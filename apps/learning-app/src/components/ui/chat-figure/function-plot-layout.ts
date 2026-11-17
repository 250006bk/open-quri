/** 関数のグラフで、線を描く点を計算する。 */
import type { QuriFigureAxis, QuriFigurePoint } from '@quri/contracts/figure'
import { compileExpression } from './expression'

/** 式の線を描くために計算する点の数。 */
const SAMPLES = 300

/** 値がこれより大きい点は描かない。1/x の 0 の近くのような発散を、目盛りに入れないため。 */
const MAX_ABS_VALUE = 1e12

/** 線を途切れずに描ける点の並び。描けない点があると、そこで次の区間に分ける。 */
export type Segment = QuriFigurePoint[]

const isDrawable = ([x, y]: QuriFigurePoint, logX: boolean, logY: boolean) =>
  Number.isFinite(x) &&
  Number.isFinite(y) &&
  Math.abs(y) < MAX_ABS_VALUE &&
  (!logX || x > 0) &&
  (!logY || y > 0)

/** 描けない点で区切り、2 点以上ある区間だけを残す。 */
function splitAtGaps(points: QuriFigurePoint[], logX: boolean, logY: boolean): Segment[] {
  const segments: Segment[] = [[]]
  for (const point of points) {
    if (isDrawable(point, logX, logY)) segments.at(-1)!.push(point)
    else if (segments.at(-1)!.length > 0) segments.push([])
  }
  return segments.filter((segment) => segment.length >= 2)
}

/** 式の線の点を、x の範囲で計算する。式が読めないときは空の配列を返す。 */
export function expressionSegments(
  expr: string,
  [x0, x1]: QuriFigurePoint,
  logX: boolean,
  logY: boolean
): Segment[] {
  const fn = compileExpression(expr)
  if (!fn) return []
  const scale = (value: number) => (logX ? Math.log10(value) : value)
  const [s0, s1] = [scale(x0), scale(x1)]
  const points = Array.from({ length: SAMPLES + 1 }, (_, k): QuriFigurePoint => {
    const scaled = s0 + ((s1 - s0) * k) / SAMPLES
    const x = logX ? 10 ** scaled : scaled
    return [x, fn(x)]
  })
  return splitAtGaps(points, logX, logY)
}

/** データの線の点。描けない点はそこで区切る。 */
export function dataSegments(points: QuriFigurePoint[], logX: boolean, logY: boolean): Segment[] {
  return splitAtGaps(points, logX, logY)
}

/**
 * 隣の点との差が、縦の範囲の半分を超えるところで区切る。
 * tan(x) や 1/x のように値が跳ぶところを、縦の線でつながないため。
 */
export function splitAtJumps(segment: Segment, yRange: number): Segment[] {
  const segments: Segment[] = [[segment[0]]]
  for (let k = 1; k < segment.length; k++) {
    if (Math.abs(segment[k][1] - segment[k - 1][1]) > yRange / 2) segments.push([])
    segments.at(-1)!.push(segment[k])
  }
  return segments.filter((part) => part.length >= 2)
}

/** 式の線を計算する x の範囲。式の線があるときは、スキーマで min と max が必須になっている。 */
export function expressionRange(x: QuriFigureAxis | undefined): QuriFigurePoint | null {
  if (x?.min === undefined || x.max === undefined || x.min >= x.max) return null
  return [x.min, x.max]
}
