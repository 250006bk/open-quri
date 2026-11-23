import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// PDF の描画は多段の非同期で、CI ではデフォルトの 1000ms を超えて waitFor が flaky になる。
configure({ asyncUtilTimeout: 5000 })

// react-syntax-highlighter の ESM 解決問題で jsdom では読み込めない。本物と同じく空セルは描画しない。
vi.mock('react-ipynb-renderer-katex', async () => {
  const React = await import('react')
  type MockCell = { source?: unknown[]; outputs?: unknown[] }
  return {
    IpynbRenderer: ({ ipynb }: { ipynb: { cells: MockCell[] } }) =>
      React.createElement(
        'div',
        { 'data-testid': 'ipynb-renderer' },
        React.createElement(
          'div',
          { className: 'ipynb-renderer-root' },
          ipynb.cells
            .filter((cell) => (cell.source?.length ?? 0) > 0 || (cell.outputs?.length ?? 0) > 0)
            .map((_, index) =>
              React.createElement('div', { key: index, 'data-cell-index': index + 1 })
            )
        )
      ),
  }
})
