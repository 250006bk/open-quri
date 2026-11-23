import { useCallback, useRef, useState, useEffect, useTransition } from 'react'
import { useSuspenseQuery } from '@tanstack/react-query'
import { IpynbRenderer } from 'react-ipynb-renderer-katex'
import './notebook-viewer.css'
import DOMPurify from 'dompurify'
import { NotebookSkeleton } from './NotebookSkeleton'
import { stableCacheKey } from './stableCacheKey'

export type NotebookViewerProps = {
  url: string
  revisedAt?: string
  /** シンタックスハイライトのテーマ（省略時は 'light'） */
  theme?: 'light' | 'dark'
  /** 画面先頭のセルを描画されたセルの序数（1-based）で通知する。空セルを数えないため cells index とは限らない */
  onCellChange?: (cell: number) => void
  /** 復元先セル（onCellChange と同じ序数）。mount 時の値だけを使い、2 未満・非整数は復元しない */
  initialCell?: number
}

type IpynbJson = {
  cells: Array<{
    cell_type: string
    source: string[]
    outputs?: Array<{
      output_type: string
      data?: Record<string, unknown>
      text?: string[]
    }>
    metadata?: Record<string, unknown>
  }>
  metadata?: Record<string, unknown>
  nbformat: number
  nbformat_minor: number
}

/** ResizeObserver の配信は rAF より後なので、フレーム数ではなく時間で静穏を判定する */
const RESTORE_SETTLE_MS = 150

/** 高さが変わり続ける教材でも復元を解除し、セル保存が止まったままにならないようにする */
const RESTORE_DEADLINE_MS = 2000

/** 上端にわずかに残った直前セルを交差と数えず、復元時にそのセルまで巻き戻らないようにする */
const OBSERVE_TOP_INSET_PX = 64

/** XSS リスクのある MIME タイプ */
const SANITIZE_MIME_TYPES = ['text/html', 'image/svg+xml'] as const

/** 文字列または文字列配列を DOMPurify でサニタイズする */
function sanitizeMimeValue(value: unknown): unknown {
  if (typeof value === 'string') return DOMPurify.sanitize(value)
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === 'string' ? DOMPurify.sanitize(item) : item))
  }
  return value
}

/** Colab 形式の #scrollTo=<id> を標準アンカー #<id> に変換する */
function normalizeAnchorLinks(source: string[]): string[] {
  return source.map((line) => line.replaceAll(/#scrollTo=([A-Za-z0-9_-]+)/g, '#$1'))
}

/** HTML / SVG 出力のサニタイズ + アンカーリンクの正規化 */
function prepareNotebook(ipynb: IpynbJson): IpynbJson {
  return {
    ...ipynb,
    cells: ipynb.cells.map((cell) => {
      const normalizedSource =
        cell.cell_type === 'markdown' ? normalizeAnchorLinks(cell.source) : cell.source

      const normalizedOutputs = cell.outputs?.map((output) => {
        if (!output.data) return output
        const sanitizedData = { ...output.data }
        for (const mime of SANITIZE_MIME_TYPES) {
          if (mime in sanitizedData) {
            sanitizedData[mime] = sanitizeMimeValue(sanitizedData[mime])
          }
        }
        return { ...output, data: sanitizedData }
      })

      if (normalizedSource === cell.source && normalizedOutputs === cell.outputs) return cell
      return { ...cell, source: normalizedSource, outputs: normalizedOutputs }
    }),
  }
}

function isIpynbJson(json: unknown): json is IpynbJson {
  return (
    typeof json === 'object' &&
    json !== null &&
    'cells' in json &&
    Array.isArray((json as IpynbJson).cells) &&
    'nbformat' in json
  )
}

async function fetchNotebook(url: string): Promise<IpynbJson> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json: unknown = await res.json()
  if (!isIpynbJson(json)) throw new Error('レスポンスが有効な ipynb 形式ではありません')
  return prepareNotebook(json)
}

export function NotebookViewer({
  url,
  revisedAt,
  theme = 'light',
  onCellChange,
  initialCell,
}: NotebookViewerProps) {
  const { data: ipynb } = useSuspenseQuery({
    queryKey: ['notebook', stableCacheKey(url), revisedAt],
    queryFn: () => fetchNotebook(url),
    retry: false,
    // 差し替えは revisedAt で queryKey が変わる。再フェッチは全セルの再描画を招き閲覧位置を失う（#78）
    staleTime: Infinity,
  })

  // 重い IpynbRenderer を同期描画すると View Transitions のスナップショットを阻むため遅らせる
  const [ready, setReady] = useState(false)
  const [, startTransition] = useTransition()
  useEffect(() => {
    startTransition(() => setReady(true))
  }, [startTransition])

  // ref にして prop が変わっても再スクロールしない。null は通知を始めてよい合図も兼ねる
  const pendingRestoreCellRef = useRef<number | null>(
    typeof initialCell === 'number' && Number.isInteger(initialCell) && initialCell >= 2
      ? initialCell
      : null
  )
  const ioRef = useRef<IntersectionObserver | null>(null)
  // 復元の再アンカー監視（ResizeObserver・静穏タイマー・デッドライン）を止める関数。監視中だけ入る。
  const stopRestoreWatchRef = useRef<(() => void) | null>(null)
  // セル要素 → セル番号（1-based）。IO のエントリからセル番号を引くために持つ。
  const cellNumbersRef = useRef<Map<Element, number>>(new Map())
  // IO は threshold 0 の跨ぎを必ず配信するので、可視率と違い交差の有無は陳腐化しない
  const intersectingCellsRef = useRef<Set<number>>(new Set())
  const ioCallbackRef = useRef<((entries: IntersectionObserverEntry[]) => void) | null>(null)
  const shouldObserveCells = onCellChange != null

  // eslint-disable-next-line react-hooks/refs -- IO を作り直さずに最新の onCellChange を参照する
  ioCallbackRef.current = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries) {
      const cell = cellNumbersRef.current.get(entry.target)
      if (cell == null) continue
      if (entry.isIntersecting) {
        intersectingCellsRef.current.add(cell)
      } else {
        intersectingCellsRef.current.delete(cell)
      }
    }
    // 復元前に先頭セル 1 を通知すると保存値が上書きされる。IO は跨いだ要素しか再通知しないので蓄積は続ける
    if (pendingRestoreCellRef.current != null) return
    // 最も見えているセルでは復元（block: 'start'）との往復が固定点にならず、保存値がずれていく
    let firstCell: number | null = null
    for (const cell of intersectingCellsRef.current) {
      if (firstCell == null || cell < firstCell) firstCell = cell
    }
    if (firstCell != null) onCellChange?.(firstCell)
  }

  const attachRoot = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) {
        ioRef.current?.disconnect()
        ioRef.current = null
        stopRestoreWatchRef.current?.()
        cellNumbersRef.current = new Map()
        intersectingCellsRef.current = new Set()
        return
      }
      const scrollContainer = node
      const root = scrollContainer.querySelector('.ipynb-renderer-root')
      if (!root) return
      stopRestoreWatchRef.current?.()

      // renderer は空セルを DOM に出さない。nbformat v3 のセルは source を持たないので optional に読む
      const renderedNotebookCells = ipynb.cells.filter(
        (cell) => (cell.source?.length ?? 0) > 0 || (cell.outputs?.length ?? 0) > 0
      )
      const cells = Array.from(root.children).slice(0, renderedNotebookCells.length)
      const cellNumbers = new Map<Element, number>()
      for (let i = 0; i < cells.length; i++) {
        const cellId = renderedNotebookCells[i].metadata?.id as string | undefined
        if (cellId) {
          cells[i].id = cellId
        }
        cellNumbers.set(cells[i], i + 1)
      }
      cellNumbersRef.current = cellNumbers
      intersectingCellsRef.current = new Set()

      // 通知に使うのは交差の有無だけなので threshold は既定（0）のまま
      if (shouldObserveCells && typeof IntersectionObserver !== 'undefined') {
        ioRef.current?.disconnect()
        const io = new IntersectionObserver((entries) => ioCallbackRef.current?.(entries), {
          root: scrollContainer,
          rootMargin: `-${OBSERVE_TOP_INSET_PX}px 0px 0px 0px`,
        })
        for (const cell of cells) io.observe(cell)
        ioRef.current = io
      }

      // 復元は observe より後に行い、以降の観測が復元後の位置を映すようにする。
      const target = pendingRestoreCellRef.current
      if (target == null) return

      const targetCell = cells[Math.min(target, cells.length) - 1]
      // セル不在（0 件等）でスクロールできなくても解除する（復元は 1 回きり・以降のセル保存を止めない）
      if (!targetCell) {
        pendingRestoreCellRef.current = null
        return
      }

      // behavior は instant（auto）＝ smooth は途中セルの IO を余計に発火させるため使わない。
      const anchor = () => targetCell.scrollIntoView({ block: 'start', behavior: 'auto' })
      anchor()

      // commit 後の高さ変化は復元完了まで再アンカーする。それより遅い変化で利用者を引き戻さない
      if (typeof ResizeObserver === 'undefined') {
        pendingRestoreCellRef.current = null
        return
      }

      let settleTimer = 0
      let deadline = 0
      let sizeObserver: ResizeObserver | null = null

      function finish() {
        stopWatching()
        pendingRestoreCellRef.current = null
      }

      function cancelRestoreOnKey(event: KeyboardEvent) {
        if (
          [' ', 'PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown'].includes(event.key)
        ) {
          finish()
        }
      }

      // 復元は未完了のまま残し、再アタッチ側でやり直せるようにする
      function stopWatching() {
        clearTimeout(settleTimer)
        clearTimeout(deadline)
        sizeObserver?.disconnect()
        sizeObserver = null
        scrollContainer.removeEventListener('wheel', finish)
        scrollContainer.removeEventListener('touchstart', finish)
        scrollContainer.removeEventListener('pointerdown', finish)
        scrollContainer.removeEventListener('keydown', cancelRestoreOnKey)
        stopRestoreWatchRef.current = null
      }

      // 復元後に利用者が操作を始めた場合は、その意図を優先して再アンカーを打ち切る。
      scrollContainer.addEventListener('wheel', finish, { passive: true })
      scrollContainer.addEventListener('touchstart', finish, { passive: true })
      scrollContainer.addEventListener('pointerdown', finish, { passive: true })
      scrollContainer.addEventListener('keydown', cancelRestoreOnKey)

      // 高さが一度も変わらない場合もこの静穏時間の経過で解除される
      const scheduleFinish = () => {
        clearTimeout(settleTimer)
        settleTimer = window.setTimeout(finish, RESTORE_SETTLE_MS)
      }
      sizeObserver = new ResizeObserver(() => {
        anchor()
        scheduleFinish()
      })
      sizeObserver.observe(root)
      scheduleFinish()
      deadline = window.setTimeout(finish, RESTORE_DEADLINE_MS)
      stopRestoreWatchRef.current = stopWatching
    },
    [ipynb, shouldObserveCells]
  )

  if (!ready) return <NotebookSkeleton />

  return (
    <div className="h-full overflow-auto bg-background px-4 pt-14 pb-4" ref={attachRoot}>
      <div className="mx-auto max-w-4xl">
        <IpynbRenderer
          ipynb={ipynb}
          bgTransparent
          // oneLight / oneDark はランタイムで利用可能だが SyntaxThemeType の型定義に含まれていない
          syntaxTheme={(theme === 'dark' ? 'oneDark' : 'oneLight') as 'xonokai'}
        />
      </div>
    </div>
  )
}
