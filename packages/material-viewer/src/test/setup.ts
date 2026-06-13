import '@testing-library/jest-dom/vitest'
import { configure } from '@testing-library/react'

// PDF は fetch → Blob → ObjectURL → Document mount → onLoadSuccess と多段の非同期で描画される。
// CI ランナーや高負荷環境ではデフォルト 1000ms を超えることがあり waitFor が flaky になるため、
// async ユーティリティのタイムアウトを引き上げて安定させる。
configure({ asyncUtilTimeout: 5000 })

// react-ipynb-renderer-katex は react-syntax-highlighter の ESM 解決問題により
// jsdom 環境でインポートできないためモック化
vi.mock('react-ipynb-renderer-katex', async () => {
  const React = await import('react')
  return {
    IpynbRenderer: () => React.createElement('div', { 'data-testid': 'ipynb-renderer' }),
  }
})
