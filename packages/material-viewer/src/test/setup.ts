import '@testing-library/jest-dom/vitest'

// react-ipynb-renderer-katex は react-syntax-highlighter の ESM 解決問題により
// jsdom 環境でインポートできないためモック化
vi.mock('react-ipynb-renderer-katex', async () => {
  const React = await import('react')
  return {
    IpynbRenderer: () => React.createElement('div', { 'data-testid': 'ipynb-renderer' }),
  }
})
