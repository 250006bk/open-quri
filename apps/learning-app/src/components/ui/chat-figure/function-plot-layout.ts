/** 関数のグラフで、線を描く点を計算する。 */
import type { QuriFigureAxis, QuriFigurePoint } from '@quri/contracts/figure'
import { compileExpression } from './expression'

/** 式の線を描くために計算する点の数。 */
const SAMPLES = 300

/** 式の値がこれより大きい点は描かない。1/x の 0 の近くのような発散を、目盛りに入れないため。 */
const MAX_EXPRESSION_VALUE = 1e12

/** 線を途切れずに描ける点の並び。描けない点があると、そこで次の区間に分ける。 */
export type Segment = QuriFigurePoint[]

// JSON の 1e400 は Infinity になり、スキーマの検証も通るので、データの点でも確かめる
const isDrawable = ([x, y]: QuriFigurePoint, logX: boolean, logY: boolean) =>
  Number.isFinite(x) && Number.isFinite(y) && (!logX || x > 0) && (!logY || y > 0)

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

/** 発散する側の範囲の端。箱ひげ図と同じく、四分位範囲のこの倍より外の値を入れない。 */
const DIVERGENT_FENCE = 3
/** 端の点の近くで計算し直した値が、端の点の値のこの倍を超えたら、その側は発散しているとみなす。 */
const DIVERGENT_GROWTH = 10
/** 端の点から隣の点までの間を、いくつに分けて計算し直すか。極が間のどこにあっても近くを計算できるよう、細かく分ける。 */
const REFINE_DIVISIONS = 64

type SampledPoint = { x: number; y: number; neighbors: number[] }

/**
 * 端の点と隣の点の間を細かく計算し直し、値が端の側へ際限なく大きくなるか。鋭い山や谷は、有限の値で止まる。
 * direction は上の端なら 1、下の端なら -1。0 の谷底では近くのどの値も 0 の何倍にもなるので、端より外へ出た値だけを数える。
 */
function growsNear(
  point: SampledPoint,
  direction: 1 | -1,
  valueAt: (x: number) => number
): boolean {
  return point.neighbors.some((neighbor) =>
    Array.from({ length: REFINE_DIVISIONS - 1 }, (_, j) =>
      valueAt(point.x + ((neighbor - point.x) * (j + 1)) / REFINE_DIVISIONS)
    ).some(
      (value) =>
        direction * (value - point.y) > 0 &&
        Math.abs(value) > DIVERGENT_GROWTH * Math.abs(point.y)
    )
  )
}

/** 縦の範囲を決める値の下限と上限。式の線が発散する側だけ、発散する点の近くの大きな値で軸が広がり曲線が平らに見えるので、外れ値を除く。 */
export function valueBounds(
  lines: { segments: Segment[]; valueAt?: (x: number) => number }[]
): QuriFigurePoint {
  const bounds = lines.map(({ segments, valueAt }) => {
    // 描けない点で切れた区間の端では、極が隣の描けない点との間にあるので、計算した点の間隔ぶん外側も調べる
    const points = segments.flatMap((segment) =>
      segment.map(([x, y], i): SampledPoint => {
        const step = Math.abs((segment[i + 1] ?? segment[i - 1])[0] - x)
        const before = segment[i - 1]?.[0] ?? x - step
        const after = segment[i + 1]?.[0] ?? x + step
        return { x, y, neighbors: [before, after] }
      })
    )
    const ys = points.map((p) => p.y).sort((a, b) => a - b)
    const [low, high] = [ys[0], ys[ys.length - 1]]
    if (!valueAt) return [low, high]
    const [q1, q3] = [ys[Math.floor(ys.length * 0.25)], ys[Math.floor(ys.length * 0.75)]]
    const fence = DIVERGENT_FENCE * (q3 - q1)
    const top = points.reduce((a, b) => (b.y > a.y ? b : a), points[0])
    const bottom = points.reduce((a, b) => (b.y < a.y ? b : a), points[0])
    return [
      growsNear(bottom, -1, valueAt) ? Math.max(low, q1 - fence) : low,
      growsNear(top, 1, valueAt) ? Math.min(high, q3 + fence) : high,
    ]
  })
  return [Math.min(...bounds.map(([b]) => b)), Math.max(...bounds.map(([, b]) => b))]
}

/** 式の線を計算する x の範囲。式の線があるときは、スキーマで min と max が必須で、逆向きの範囲は読み取りで拒む。 */
export function expressionRange(x: QuriFigureAxis | undefined): QuriFigurePoint | null {
  if (x?.min === undefined || x.max === undefined) return null
  return [x.min, x.max]
}
