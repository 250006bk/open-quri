import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { MarkdownArtifactDocument } from './MarkdownArtifactDocument'

const PIXEL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='

describe('MarkdownArtifactDocument', () => {
  it('見出し・表・数式を Markdown として描く', () => {
    const { container } = render(
      <MarkdownArtifactDocument
        markdown={'# 二分探索\n\n| n | 回数 |\n| - | - |\n| 8 | 3 |\n\n$\\log_2 n$\n'}
      />
    )

    expect(screen.getByRole('heading', { level: 1, name: '二分探索' })).toBeInTheDocument()
    expect(screen.getByRole('cell', { name: '3' })).toBeInTheDocument()
    expect(container.querySelector('.katex')).not.toBeNull()
  })

  it.each([
    ['https', '![外の図](https://example.com/a.png)'],
    ['http', '![外の図](http://example.com/a.png)'],
    ['プロトコル相対', '![外の図](//example.com/a.png)'],
    ['相対パス', '![外の図](a.png)'],
    ['リンクの中', '[![外の図](https://example.com/a.png)](https://example.com/)'],
  ])('外を指す画像（%s）は読み込まず、代わりの文字を出す', (_name, markdown) => {
    render(<MarkdownArtifactDocument markdown={markdown} />)

    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(screen.getByText('外の図')).toBeInTheDocument()
  })

  it('data: の画像は、原稿の中にあるものなので描く', () => {
    render(<MarkdownArtifactDocument markdown={`![1 画素の図](${PIXEL})`} />)

    expect(screen.getByRole('img', { name: '1 画素の図' })).toHaveAttribute('src', PIXEL)
  })

  it('生の HTML は要素として描かない', () => {
    render(
      <MarkdownArtifactDocument
        markdown={'<button>押す</button>\n\n<img src="https://example.com/a.png" alt="外">\n'}
      />
    )

    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
  })
})
