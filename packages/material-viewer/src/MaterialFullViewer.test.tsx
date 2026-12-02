import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import { MaterialFullViewer } from './MaterialFullViewer'
import type { PdfViewerHandle } from './PdfViewer'

// viewer 本体の挙動は各 viewer のテストが担当するため、ここでは振り分けと prop の受け渡しだけを見る。
const pdfViewerProps: Array<Record<string, unknown>> = []
const notebookViewerProps: Array<Record<string, unknown>> = []

vi.mock('./PdfViewer', () => ({
  PdfViewer: (props: Record<string, unknown>) => {
    pdfViewerProps.push(props)
    return <div data-testid="mock-pdf-viewer" />
  },
}))

vi.mock('./NotebookViewer', () => ({
  NotebookViewer: (props: Record<string, unknown>) => {
    notebookViewerProps.push(props)
    return <div data-testid="mock-notebook-viewer" />
  },
}))

describe('MaterialFullViewer', () => {
  beforeEach(() => {
    pdfViewerProps.length = 0
    notebookViewerProps.length = 0
  })

  it('PDF 教材では initialPage を full モードの PdfViewer へ pass-through する', () => {
    render(
      <MaterialFullViewer
        url="https://example.com/slides.pdf"
        onPageChange={vi.fn()}
        initialPage={7}
      />
    )

    expect(screen.getByTestId('mock-pdf-viewer')).toBeInTheDocument()
    expect(pdfViewerProps[0]).toMatchObject({ mode: 'full', initialPage: 7 })
  })

  it('initialPage 未指定なら PdfViewer にも undefined のまま渡る（復元しない）', () => {
    render(<MaterialFullViewer url="https://example.com/slides.pdf" onPageChange={vi.fn()} />)

    expect(pdfViewerProps[0]?.initialPage).toBeUndefined()
  })

  it('notebook 教材では initialPage をセル番号として NotebookViewer の initialCell へ pass-through する', () => {
    const onPageChange = vi.fn()
    render(
      <MaterialFullViewer
        url="https://example.com/notebook.ipynb"
        onPageChange={onPageChange}
        initialPage={7}
      />
    )

    expect(screen.getByTestId('mock-notebook-viewer')).toBeInTheDocument()
    expect(screen.queryByTestId('mock-pdf-viewer')).not.toBeInTheDocument()
    expect(notebookViewerProps[0]).toMatchObject({ initialCell: 7 })
    // 観測の出口も同じ onPageChange に接続する（親から見れば PDF と同じ「位置の通知」）
    expect(notebookViewerProps[0]?.onCellChange).toBe(onPageChange)
  })

  it('PDF 教材ではページ移動の ref を full モードの PdfViewer へ渡す', () => {
    const ref = createRef<PdfViewerHandle>()
    render(
      <MaterialFullViewer url="https://example.com/slides.pdf" onPageChange={vi.fn()} ref={ref} />
    )

    expect(pdfViewerProps[0]).toMatchObject({ mode: 'full' })
    expect(pdfViewerProps[0]?.ref).toBe(ref)
  })

  it('notebook 教材ではページ移動の ref を NotebookViewer へ渡さない', () => {
    const ref = createRef<PdfViewerHandle>()
    render(
      <MaterialFullViewer
        url="https://example.com/notebook.ipynb"
        onPageChange={vi.fn()}
        ref={ref}
      />
    )

    expect(notebookViewerProps[0]?.ref).toBeUndefined()
  })

  it('initialPage 未指定なら NotebookViewer にも undefined のまま渡る（復元しない）', () => {
    render(<MaterialFullViewer url="https://example.com/notebook.ipynb" onPageChange={vi.fn()} />)

    expect(notebookViewerProps[0]?.initialCell).toBeUndefined()
  })
})
