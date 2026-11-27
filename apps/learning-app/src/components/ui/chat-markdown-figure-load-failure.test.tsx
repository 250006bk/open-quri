import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

// 図のコードの読み込みが一度失敗した状況（回線が切れたなど）を作る
let failNextLoad = true
let loadCount = 0
vi.mock('./chat-figure/chat-figure-block', async (importOriginal) => {
  loadCount += 1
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

afterEach(() => {
  vi.useRealTimers()
})

// React の lazy は失敗した読み込みを覚え続けるので、回線が戻ったあとの図も出ることを確かめる
describe('ChatMarkdown — 図のコードの読み込みに失敗したとき', () => {
  it('その図は出さずに本文を残し、少し待ってから次に図を描くときに読み込み直す', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const first = render(<ChatMarkdown>{answer}</ChatMarkdown>)
    expect(await screen.findByText('本文。')).toBeInTheDocument()
    await vi.waitFor(() => expect(failNextLoad).toBe(false))
    expect(screen.queryByRole('img')).toBeNull()

    // 回答が流れている間に図のコードが変わっても、すぐには読み込み直さない
    first.rerender(<ChatMarkdown>{answer.replace('FP32', 'FP-32')}</ChatMarkdown>)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(loadCount).toBe(1)
    first.unmount()

    await vi.advanceTimersByTimeAsync(10_000)
    render(<ChatMarkdown>{answer}</ChatMarkdown>)
    expect(await screen.findByRole('img', { name: figure.caption })).toBeInTheDocument()
  })
})
