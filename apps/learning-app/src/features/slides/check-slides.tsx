import { createRoot, type Root } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { lintQuriFigure } from '@/lib/lint-quri-figure'
import { renderSlides, SLIDE_HEIGHT, SLIDE_WIDTH } from './render-slides'
import { SlideFrame } from './components/SlideFrame'

export type SlideCheckReport = {
  slides: number
  /** 枠からはみ出したスライドの番号（1 から） */
  overflowing: number[]
  /** 形式に合わず描けなかった図のあるスライドの番号 */
  invalidFigures: number[]
  /** 描けるが作りが不自然な図 */
  figureIssues: { slide: number; issue: string }[]
}

// 下の余白に少しかかる程度は見た目では分からないので数えない（検証で決めた値）
const OVERFLOW_Y_TOLERANCE = 16
const OVERFLOW_X_TOLERANCE = 4

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))

// 描かれない SVG の要素（切り取りの形や定義）の中は測らない
const UNRENDERED_SVG = 'clipPath, defs, mask, marker, symbol, pattern'

/** clip-path で切り取られる要素の、切り取りの形の画面上の枠。切り取られなければ null */
function clipBox(element: SVGElement): DOMRect | null {
  const clipped = element.closest<SVGGraphicsElement>('[clip-path]')
  const id = /url\(#(.+)\)/.exec(clipped?.getAttribute('clip-path') ?? '')?.[1]
  const clip = id ? element.ownerDocument.getElementById(id) : null
  const matrix = clipped?.getScreenCTM()
  if (!clip || !matrix) return null
  // 切り取りの形は、切り取られる要素の座標で書かれている（clipPathUnits の既定の userSpaceOnUse）
  const corners = [...clip.children]
    .filter((shape): shape is SVGGraphicsElement => shape instanceof SVGGraphicsElement)
    .flatMap((shape) => {
      const { x, y, width, height } = shape.getBBox()
      return [
        [x, y],
        [x + width, y],
        [x, y + height],
        [x + width, y + height],
      ].map(([px, py]) => new DOMPoint(px, py).matrixTransform(matrix))
    })
  if (corners.length === 0) return null
  const left = Math.min(...corners.map((p) => p.x))
  const top = Math.min(...corners.map((p) => p.y))
  return new DOMRect(
    left,
    top,
    Math.max(...corners.map((p) => p.x)) - left,
    Math.max(...corners.map((p) => p.y)) - top
  )
}

/** 要素が画面に見える枠。図（SVG）の中で切り取られる部分は除く */
function visibleBox(element: Element): DOMRect | null {
  if (element instanceof SVGElement && element.closest(UNRENDERED_SVG)) return null
  const rect = element.getBoundingClientRect()
  const clip = element instanceof SVGElement ? clipBox(element) : null
  if (!clip) return rect
  const left = Math.max(rect.left, clip.left)
  const top = Math.max(rect.top, clip.top)
  const right = Math.min(rect.right, clip.right)
  const bottom = Math.min(rect.bottom, clip.bottom)
  return right > left && bottom > top ? new DOMRect(left, top, right - left, bottom - top) : null
}

/** スライド（section）の中身が、枠からはみ出して見えるか */
export function measureOverflow(section: HTMLElement): boolean {
  const box = section.getBoundingClientRect()
  const style = getComputedStyle(section)
  const bottomLimit = box.bottom - Number.parseFloat(style.paddingBottom)
  const rightLimit = box.right - Number.parseFloat(style.paddingRight)
  let overflowY = 0
  let overflowX = 0
  for (const element of section.querySelectorAll('*')) {
    // 図（SVG）の枠は中の文字や線を切り取らないので、中の要素も、切り取られる部分を除いて測る
    const rect = visibleBox(element)
    if (!rect || (rect.width === 0 && rect.height === 0)) continue
    // 左と上は余白の中も見えるので、スライドの端を越えて欠ける分だけを数える
    overflowY = Math.max(overflowY, rect.bottom - bottomLimit, box.top - rect.top)
    overflowX = Math.max(overflowX, rect.right - rightLimit, box.left - rect.left)
  }
  const wideCode = [...section.querySelectorAll('pre')].some(
    (pre) => pre.scrollWidth > pre.clientWidth + 2
  )
  return overflowY > OVERFLOW_Y_TOLERANCE || overflowX > OVERFLOW_X_TOLERANCE || wideCode
}

/** 原稿を表示と同じ部品で描き、はみ出し・描けない図・作りが不自然な図を調べる（生成したスライドを直させるため） */
export async function checkSlides(markdown: string): Promise<SlideCheckReport> {
  const deck = renderSlides(markdown)
  const invalidFigures = deck.slides.flatMap((slide, i) =>
    slide.invalidFigureCount > 0 ? [i + 1] : []
  )
  const figureIssues = deck.slides.flatMap((slide, i) =>
    slide.figures.flatMap((figure) =>
      lintQuriFigure(figure).map((issue) => ({ slide: i + 1, issue }))
    )
  )

  const host = document.createElement('div')
  host.style.cssText = `position:absolute;left:-${SLIDE_WIDTH * 2}px;top:0;width:${SLIDE_WIDTH}px`
  // 表示（SlideDeck）と同じく左から右で描く（画面が右から左の言語でも、図の配置を表示と揃える）
  host.dir = 'ltr'
  const style = document.createElement('style')
  style.textContent = deck.css
  host.append(style)
  document.body.append(host)
  const roots: { frame: HTMLDivElement; root: Root }[] = []
  try {
    // 描く途中で例外が出ても、作った root と host は finally で片付ける
    for (const slide of deck.slides) {
      const frame = document.createElement('div')
      frame.style.cssText = `width:${SLIDE_WIDTH}px;height:${SLIDE_HEIGHT}px;overflow:hidden`
      host.append(frame)
      const root = createRoot(frame)
      roots.push({ frame, root })
      flushSync(() => root.render(<SlideFrame slide={slide} />))
    }
    // 図は置き場所の大きさを測ってから描き直すので、描き終わるのを待ってから測る
    await nextFrame()
    await nextFrame()
    const overflowing = roots.flatMap(({ frame }, i) => {
      const section = frame.querySelector<HTMLElement>('section')
      return section && measureOverflow(section) ? [i + 1] : []
    })
    return { slides: deck.slides.length, overflowing, invalidFigures, figureIssues }
  } finally {
    for (const { root } of roots) root.unmount()
    host.remove()
  }
}
