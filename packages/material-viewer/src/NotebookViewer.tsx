import { useCallback, useState, useEffect, useTransition } from 'react'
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
export function NotebookViewer({ url, revisedAt, theme = 'light' }: NotebookViewerProps) {
  const { data: ipynb } = useSuspenseQuery({
    queryKey: ['notebook', stableCacheKey(url), revisedAt],
    queryFn: () => fetchNotebook(url),
    retry: false,
  })

  // IpynbRenderer は重いため、キャッシュヒット時にも flushSync 内で同期レンダリング
  // されると View Transitions API のスナップショット取得がブロックされる。
  // startTransition で遅延させ、初回はスケルトンを返すことでトランジションを維持する。
  const [ready, setReady] = useState(false)
  const [, startTransition] = useTransition()
  useEffect(() => {
    startTransition(() => setReady(true))
  }, [startTransition])

  // ref コールバックでセルの metadata.id を DOM 要素の id 属性に反映する
  const applyIds = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return
      const root = node.querySelector('.ipynb-renderer-root')
      if (!root) return
      for (let i = 0; i < ipynb.cells.length && i < root.children.length; i++) {
        const cellId = ipynb.cells[i].metadata?.id as string | undefined
        if (cellId) {
          root.children[i].id = cellId
        }
      }
    },
    [ipynb]
  )

  if (!ready) return <NotebookSkeleton />

  return (
    <div className="h-full overflow-auto bg-background px-4 pt-14 pb-4" ref={applyIds}>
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
