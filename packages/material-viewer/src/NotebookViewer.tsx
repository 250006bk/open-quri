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
  /**
   * IO が観測した現在セル番号（1-based）を親に通知する。通知するのは「文書順で最初に
   * 交差しているセル」＝画面先頭に見えているセル。復元（`initialCell`）が完了するまでは
   * 通知しない。省略時はセル位置を観測しない（preview 表示など位置を使わない呼び出し）。
   *
   * 番号は「描画されたセルの序数」で、ipynb の cells index とは一致しないことがある
   * （source も outputs も空のセルはレンダラが DOM を出さない）。保存側も復元側も同じ序数を
   * 使うため往復は固定点になり、閲覧位置としては正しく機能する。
   */
  onCellChange?: (cell: number) => void
  /**
   * 復元先セル（1-based・`onCellChange` と同じ序数）。セル DOM の出現時にこのセルへ instant
   * スクロールする。未指定 / 2 未満 / 非整数は復元しない。総セル数を超える値は最終セルに
   * クランプする。mount 時点の値で確定するため、復元後にこの prop を変えても再スクロールしない
   * （教材切替は親が key で remount して新しい値を渡す）。
   */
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

/**
 * 復元の再アンカーを終える「静穏時間」（ms）。フレーム数で判定しないのは、ResizeObserver の
 * 配信が requestAnimationFrame より後（レイアウト後）に起きるため、1 フレーム待ちだと変化が
 * 届く前に打ち切ってしまうため。
 */
const RESTORE_SETTLE_MS = 150

/**
 * 復元の再アンカーを打ち切るまでの上限（ms）。高さが変わり続ける教材でも必ず復元を解除し、
 * 以降のセル保存が永久に止まらないようにするための保険。
 */
const RESTORE_DEADLINE_MS = 2000

/**
 * 観測領域の上端を内側へ寄せる量（px）。交差判定は threshold 0（1 px でも重なれば交差）なので、
 * 上端に少し残った直前セルが「文書順で最初に交差しているセル」になり、復元時にそのセルの先頭
 * まで巻き戻る。この量までの残りは交差と数えない。
 *
 * セル高がこの値を下回る教材では、復元直後に一度だけ次のセルが保存される（そこで安定し、
 * ずれ続けることはない）。
 */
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

/**
 * Jupyter Notebook (.ipynb) ビューアコンポーネント。
 * react-ipynb-renderer-katex をラップし、将来の描画エンジン差し替えに備える。
 */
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
    // 同一 (URL, revisedAt) の notebook は不変で、差し替えは revisedAt が queryKey ごと切り替える。
    // タブ復帰での再フェッチは同じ内容の別オブジェクトを返すだけで、IpynbRenderer の全セル再描画と
    // ref callback の付け直しを招く（PDF では同じ経路で閲覧位置が失われた・#78）。
    staleTime: Infinity,
  })

  // IpynbRenderer は重いため、キャッシュヒット時にも flushSync 内で同期レンダリング
  // されると View Transitions API のスナップショット取得がブロックされる。
  // startTransition で遅延させ、初回はスケルトンを返すことでトランジションを維持する。
  const [ready, setReady] = useState(false)
  const [, startTransition] = useTransition()
  useEffect(() => {
    startTransition(() => setReady(true))
  }, [startTransition])

  // 復元先セル。ref にするのは、親が保存値を更新して prop が変わっても再スクロールさせないため。
  // null は復元不要／復元済みで、IO 観測を親に通知してよい合図も兼ねる。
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
  // 現在交差しているセル番号の集合。IO は threshold 0 の跨ぎを必ず配信するため、
  // 「交差しているか」の真偽値はこの集合で常に最新に保てる（可視率と違い陳腐化しない）。
  const intersectingCellsRef = useRef<Set<number>>(new Set())
  const ioCallbackRef = useRef<((entries: IntersectionObserverEntry[]) => void) | null>(null)
  const shouldObserveCells = onCellChange != null

  // ref callback pattern: IO を作り直さずに最新の onCellChange を参照するため render 中に更新する
  // eslint-disable-next-line react-hooks/refs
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
    // 復元完了までは通知しない。マウント直後の「先頭に見えているセル＝1」が復元スクロールより
    // 先に届くと、保存済みセルが 1 で上書きされて復元が自壊する。交差状態の蓄積は上で続ける
    // （IO は threshold を跨いだ要素しか再通知しないため、捨てると解除後の状態が欠ける）。
    if (pendingRestoreCellRef.current != null) return
    // 「最も見えているセル」ではなく「文書順で最初に交差しているセル」を通知する。セル高は画面高と
    // 無相関なので、前者だと復元（block: 'start'）との往復が固定点にならず保存値が下へずれていく。
    let firstCell: number | null = null
    for (const cell of intersectingCellsRef.current) {
      if (firstCell == null || cell < firstCell) firstCell = cell
    }
    if (firstCell != null) onCellChange?.(firstCell)
  }

  // セル DOM の attach 時に metadata.id の反映・位置観測・保存位置への復元を開始し、
  // detach 時に Observer とタイマーをまとめて解放する。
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

      // renderer は source と outputs がともに空のセルを DOM へ出さないため、元の cells 配列では
      // なく描画対象だけに絞った順序を直下 DOM と対応させる。source を optional に読むのは
      // nbformat v3 のセルが source ではなく input を持つためで、必ずあると仮定すると型から
      // 外れた実データで ref callback ごと TypeError になり教材が表示できなくなる。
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

      // jsdom 等 IntersectionObserver の無い環境では観測しない。threshold は既定（0）のみ —
      // 通知に使うのは交差の有無だけで、可視率は見ないため。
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

      // markdown 本文などが commit 後に高さを変えるため、変化中は復元先へ再アンカーする。
      // 吸収できるのは復元完了までに届いた変化だけで、それより遅い画像読み込みは対象外
      // （すでにスクロールを始めた利用者を引き戻さないための線引き）。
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

      // 監視の停止だけを行う（復元の完了判定はしない）。アンマウントや再アタッチでは復元を
      // 未完了のまま残し、再アタッチ側でやり直せるようにする。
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
