import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

// 図のコードの読み込みが一度失敗した状況（回線が切れたなど）を作る
let failNextLoad = true
vi.mock('./chat-figure/chat-figure-block', async (importOriginal) => {
  if (failNextLoad) {
    failNextLoad = false
    throw new Error('chunk load failed')
  }
  return importOriginal()
})

import { ChatMarkdown } from './chat-markdown'

const figure = {
  kind: 'bars',
  caption: 'INT8 にすると、重みのメモリは FP32 の 4 分の 1 になる。',
  items: [
    { label: 'FP32', value: 28 },
    { label: 'INT8', value: 7 },
  ],
}
const answer = `本文。\n\n\`\`\`quri-figure\n${JSON.stringify(figure)}\n\`\`\`\n`

// React の lazy は、一度失敗した読み込みを覚え続ける。
// 失敗が残ると、回線が戻ってもその後の回答の図が出なくなる（レビュー指摘の回帰防止）。
describe('ChatMarkdown — 図のコードの読み込みに失敗したとき', () => {
  it('その図は出さずに本文を残し、次に図を描くときに読み込み直す', async () => {
    const first = render(<ChatMarkdown>{answer}</ChatMarkdown>)
    expect(await screen.findByText('本文。')).toBeInTheDocument()
    await vi.waitFor(() => expect(failNextLoad).toBe(false))
    expect(screen.queryByRole('img')).toBeNull()
    first.unmount()

    render(<ChatMarkdown>{answer}</ChatMarkdown>)
    expect(await screen.findByRole('img', { name: figure.caption })).toBeInTheDocument()
  })
})
