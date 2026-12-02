import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { SlideDeck } from './SlideDeck'

const deck = (body: string) => `---\nmarp: true\ntheme: meridian\npaginate: true\n---\n\n${body}`

const threeSlides = deck(
  '## 一枚目\n\n本文1\n\n---\n\n## 二枚目\n\n本文2\n\n---\n\n## 三枚目\n\n本文3\n'
)

describe('SlideDeck', () => {
  it('指定した番号のスライドと、全体の枚数のうちの位置を出す', () => {
    render(<SlideDeck markdown={threeSlides} slideIndex={1} onSlideIndexChange={() => {}} />)

    expect(screen.getByRole('heading', { name: '二枚目' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '一枚目' })).not.toBeInTheDocument()
    expect(screen.getByText('2 / 3')).toBeInTheDocument()
  })

  it('次へと前へで、隣のスライドの番号を知らせる', async () => {
    const onSlideIndexChange = vi.fn()
    render(
      <SlideDeck markdown={threeSlides} slideIndex={1} onSlideIndexChange={onSlideIndexChange} />
    )

    await userEvent.click(screen.getByRole('button', { name: '次のスライド' }))
    await userEvent.click(screen.getByRole('button', { name: '前のスライド' }))

    expect(onSlideIndexChange.mock.calls).toEqual([[2], [0]])
  })

  it('端のスライドでは、その先へ進むボタンを押せない', () => {
    render(<SlideDeck markdown={threeSlides} slideIndex={2} onSlideIndexChange={() => {}} />)

    expect(screen.getByRole('button', { name: '次のスライド' })).toBeDisabled()
  })

  it('原稿に書かれた生の HTML は要素にせず、文字として出す', () => {
    const { container } = render(
      <SlideDeck
        markdown={deck('## 題\n\n<script>alert(1)</script><b>太字</b>\n')}
        slideIndex={0}
        onSlideIndexChange={() => {}}
      />
    )

    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('b')).toBeNull()
    expect(screen.getByText(/<b>太字<\/b>/)).toBeInTheDocument()
  })

  it('閉じの記号の直後に日本語が続く太字も、太字にする', () => {
    render(
      <SlideDeck
        markdown={deck('## 題\n\n**テストオラクル（test oracle）**は判定の根拠。\n')}
        slideIndex={0}
        onSlideIndexChange={() => {}}
      />
    )

    expect(screen.getByText('テストオラクル（test oracle）').tagName).toBe('STRONG')
  })

  it('quri-figure のコードブロックは、コードではなく図として出す', () => {
    const figure = JSON.stringify({
      kind: 'steps',
      title: '縮小の過程',
      caption: '失敗を保ったまま小さくする',
      items: [{ label: '100' }, { label: '88' }],
    })
    const { container } = render(
      <SlideDeck
        markdown={deck(`## 題\n\n\`\`\`quri-figure\n${figure}\n\`\`\`\n`)}
        slideIndex={0}
        onSlideIndexChange={() => {}}
      />
    )

    expect(screen.getByText('縮小の過程')).toBeInTheDocument()
    expect(screen.getByText('失敗を保ったまま小さくする')).toBeInTheDocument()
    expect(container.querySelector('code.language-quri-figure')).toBeNull()
  })
})
