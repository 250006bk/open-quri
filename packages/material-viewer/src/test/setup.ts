import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// PDF は fetch → Blob → ObjectURL → Document mount → onLoadSuccess と多段の非同期で描画される。
// CI ランナーや高負荷環境ではデフォルト 1000ms を超えることがあり waitFor が flaky になるため、
// async ユーティリティのタイムアウトを引き上げて安定させる。
configure({ asyncUtilTimeout: 5000 })

// react-ipynb-renderer-katex は react-syntax-highlighter の ESM 解決問題により
// jsdom 環境でインポートできないためモック化。
// 本物と同様に空セルを省き、描画対象セルと `.ipynb-renderer-root` 直下DOMを対応させる。
// `data-cell-index` は描画順をテストから特定するための目印（本物には無い属性）。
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
