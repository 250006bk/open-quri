/** 関数のグラフで、線を描く点を計算する。 */
import type { QuriFigureAxis, QuriFigurePoint } from '@quri/contracts/figure'
import { compileExpression } from './expression'

/** 式の線を描くために計算する点の数。 */
const SAMPLES = 300

/** 式の値がこれより大きい点は描かない。1/x の 0 の近くのような発散を、目盛りに入れないため。 */
const MAX_EXPRESSION_VALUE = 1e12

/** 線を途切れずに描ける点の並び。描けない点があると、そこで次の区間に分ける。 */
export type Segment = QuriFigurePoint[]

// データの点は JSON なので有限の数。式の NaN と Infinity は、MAX_EXPRESSION_VALUE で除く
const isDrawable = ([x, y]: QuriFigurePoint, logX: boolean, logY: boolean) =>
  (!logX || x > 0) && (!logY || y > 0)

/** 描けない点で区切り、2 点以上ある区間だけを残す。 */
function splitAtGaps(
  points: QuriFigurePoint[],
  canDraw: (point: QuriFigurePoint) => boolean
): Segment[] {
  const segments: Segment[] = [[]]
  for (const point of points) {
    if (canDraw(point)) segments.at(-1)!.push(point)
    else segments.push([])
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
  return splitAtGaps(
    points,
    (point) => isDrawable(point, logX, logY) && Math.abs(point[1]) < MAX_EXPRESSION_VALUE
  )
}

/** データの線の点。描けない点はそこで区切る。 */
export function dataSegments(points: QuriFigurePoint[], logX: boolean, logY: boolean): Segment[] {
  return splitAtGaps(points, (point) => isDrawable(point, logX, logY))
}

const isBetween = (value: number, a: number, b: number) =>
  value >= Math.min(a, b) && value <= Math.max(a, b)

/** tan(x) や 1/x の跳びで区切る。差が縦の範囲の半分を超え、間の値が両端の間にない所を跳びとみなす。 */
export function splitAtJumps(
  segment: Segment,
  yRange: number,
  valueAt: (x: number) => number
): Segment[] {
  const segments: Segment[] = [[segment[0]]]
  for (let k = 1; k < segment.length; k++) {
    const [[xa, ya], [xb, yb]] = [segment[k - 1], segment[k]]
    if (Math.abs(yb - ya) > yRange / 2 && !isBetween(valueAt((xa + xb) / 2), ya, yb)) {
      segments.push([])
    }
    segments.at(-1)!.push(segment[k])
  }
  return segments.filter((part) => part.length >= 2)
}

/** 発散する式の線で、縦の範囲に入れない上下の値の割合。 */
const DIVERGENT_TRIM = 0.05
/** 値の全体の幅が、中央の値の幅のこの倍を超える線を、発散しているとみなす。 */
const DIVERGENT_SPREAD = 4

/** 縦の範囲を決める値の下限と上限。発散する式の線は、跳びの近くの大きな値で軸が広がり曲線が平らに見えるので、上下の値を除く。 */
export function valueBounds(
  lines: { segments: Segment[]; valueAt?: (x: number) => number }[]
): QuriFigurePoint {
  const bounds = lines.map(({ segments, valueAt }) => {
    const ys = segments
      .flat()
      .map((p) => p[1])
      .sort((a, b) => a - b)
    const [low, high] = [ys[0], ys[ys.length - 1]]
    const cut = Math.floor(ys.length * DIVERGENT_TRIM)
    const [innerLow, innerHigh] = [ys[cut], ys[ys.length - 1 - cut]]
    // 描けない点か跳びで線が切れていないと、鋭い山のような正しい形まで削ってしまう
    const diverges =
      valueAt !== undefined &&
      high - low > DIVERGENT_SPREAD * (innerHigh - innerLow) &&
      (segments.length > 1 ||
        segments.some((segment) => splitAtJumps(segment, high - low, valueAt).length > 1))
    return diverges ? [innerLow, innerHigh] : [low, high]
  })
  return [Math.min(...bounds.map(([b]) => b)), Math.max(...bounds.map(([, b]) => b))]
}

/** 式の線を計算する x の範囲。式の線があるときは、スキーマで min と max が必須で、逆向きの範囲は読み取りで拒む。 */
export function expressionRange(x: QuriFigureAxis | undefined): QuriFigurePoint | null {
  if (x?.min === undefined || x.max === undefined) return null
  return [x.min, x.max]
}
