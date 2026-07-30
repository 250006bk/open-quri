import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MaterialFullViewer } from './MaterialFullViewer'

// PdfViewer / NotebookViewer を mock し、MaterialFullViewer の「教材種別の振り分けと
// prop の受け渡し」だけを検証する（viewer 本体の挙動は各 viewer のテストが担当）。
const pdfViewerProps: Array<Record<string, unknown>> = []

vi.mock('./PdfViewer', () => ({
  PdfViewer: (props: Record<string, unknown>) => {
    pdfViewerProps.push(props)
    return <div data-testid="mock-pdf-viewer" />
  },
}))

vi.mock('./NotebookViewer', () => ({
  NotebookViewer: () => <div data-testid="mock-notebook-viewer" />,
}))

describe('MaterialFullViewer', () => {
  beforeEach(() => {
    pdfViewerProps.length = 0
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

  it('notebook 教材では initialPage を渡しても NotebookViewer が描画される（ページ概念が無いため無視）', () => {
    render(
      <MaterialFullViewer
        url="https://example.com/notebook.ipynb"
        onPageChange={vi.fn()}
        initialPage={7}
      />
    )

    expect(screen.getByTestId('mock-notebook-viewer')).toBeInTheDocument()
    expect(screen.queryByTestId('mock-pdf-viewer')).not.toBeInTheDocument()
  })
})
