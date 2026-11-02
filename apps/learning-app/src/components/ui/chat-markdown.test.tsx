import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'

import { ChatMarkdown } from './chat-markdown'

afterEach(() => {
  vi.restoreAllMocks()
})

const HIGHLIGHT_TIMEOUT = 15000

describe('ChatMarkdown — コードブロックとインラインコードの振り分け', () => {
  it('各 Markdown 本文ブロックの方向を本文から自動判定する', () => {
    const { container } = render(
      <ChatMarkdown>{'عربي\n\n## English\n\n- مختلط\n\n> цитата'}</ChatMarkdown>
    )

    for (const block of container.querySelectorAll('p, h2, ul, li, blockquote')) {
      expect(block).toHaveAttribute('dir', 'auto')
      expect(block).toHaveAttribute('lang', '')
    }
  })

  it('ストリーミングで本文が更新されても既存段落要素を維持する', () => {
    const { container, rerender } = render(<ChatMarkdown>{'عربي'}</ChatMarkdown>)
    const paragraph = container.querySelector('p')

    rerender(<ChatMarkdown>{'عربي English'}</ChatMarkdown>)

    expect(container.querySelector('p')).toBe(paragraph)
  })

  it('表の列順を保ち、セル本文の方向だけを自動判定する', () => {
    const { container } = render(
      <ChatMarkdown>{'| العربية | English |\n| --- | --- |\n| قيمة | value |'}</ChatMarkdown>
    )

    const table = container.querySelector('table')
    expect(table).toHaveAttribute('dir', 'auto')
    expect(Array.from(table!.querySelectorAll('th')).map((cell) => cell.textContent)).toEqual([
      'العربية',
      'English',
    ])
    expect(
      Array.from(table!.querySelectorAll('tr')[1].querySelectorAll('td')).map(
        (cell) => cell.textContent
      )
    ).toEqual(['قيمة', 'value'])
    expect(table!.querySelectorAll('tr')[0]).not.toHaveAttribute('dir')
    expect(table!.querySelectorAll('tr')[1]).not.toHaveAttribute('dir')
    for (const cell of table!.querySelectorAll('th, td')) {
      expect(cell).toHaveAttribute('dir', 'auto')
      expect(cell).toHaveAttribute('lang', '')
    }
  })

  it('数式は LTR の分離されたまとまりとして描画する', () => {
    const { container } = render(<ChatMarkdown>{'عربي $x + y$ عربي'}</ChatMarkdown>)

    expect(container.querySelector('.katex')).toHaveAttribute('dir', 'ltr')
  })

  describe('ブロックコード（fenced code block）', () => {
    it(
      '言語指定付きコードブロックが CodeBlock 要素として描画される',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(<ChatMarkdown>{'```python\nprint(1)\n```'}</ChatMarkdown>)

        await waitFor(() => expect(container.textContent).toContain('print(1)'), { timeout: 10000 })
        expect(container.querySelector('.chat-shiki, .code-block-plain')).toHaveAttribute(
          'dir',
          'ltr'
        )
        expect(container.querySelector('.chat-shiki, .code-block-plain')).toHaveAttribute(
          'lang',
          ''
        )

        // コピーボタンが存在する（CodeBlock 由来）
        const copyButton = screen.getByRole('button')
        expect(copyButton).toHaveAttribute('aria-label')
      }
    )

    it(
      '言語指定なしコードブロックでも CodeBlock として描画される',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(
          <ChatMarkdown>{'```\nplain text\nno language\n```'}</ChatMarkdown>
        )

        await waitFor(() => expect(container.textContent).toContain('plain text'), {
          timeout: 10000,
        })
      }
    )

    it('複数行のコードブロックが全行表示される', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      const { container } = render(
        <ChatMarkdown>{'```javascript\nline1\nline2\nline3\n```'}</ChatMarkdown>
      )

      await waitFor(
        () => {
          expect(container.textContent).toContain('line1')
          expect(container.textContent).toContain('line2')
          expect(container.textContent).toContain('line3')
        },
        { timeout: 10000 }
      )
    })
  })

  describe('インラインコード', () => {
    it('インラインコードは <code> 要素として描画され、コピーボタンは存在しない', () => {
      render(<ChatMarkdown>{'テキスト中に `inlineCode` があります'}</ChatMarkdown>)

      const inlineCode = screen.getByText('inlineCode')
      expect(inlineCode.tagName).toBe('CODE')
      expect(inlineCode).toHaveAttribute('dir', 'ltr')
      expect(screen.queryByRole('button')).toBeNull()
    })

    it('複数のインラインコードが混在するテキスト', () => {
      render(<ChatMarkdown>{'`foo` と `bar` と `baz`'}</ChatMarkdown>)

      const codeElements = screen.getAllByText(/foo|bar|baz/)
      expect(codeElements).toHaveLength(3)
      codeElements.forEach((el) => {
        expect(el.tagName).toBe('CODE')
      })
    })
  })

  describe('既存 Markdown 機能の回帰', () => {
    it('太字と斜体が正しくレンダリングされる', () => {
      render(<ChatMarkdown>{'**太字** と *斜体*'}</ChatMarkdown>)

      expect(screen.getByText('太字').tagName).toBe('STRONG')
      expect(screen.getByText('斜体').tagName).toBe('EM')
    })

    it('リンクが正しくレンダリングされる', () => {
      render(<ChatMarkdown>{'[リンク](https://example.com)'}</ChatMarkdown>)

      const link = screen.getByRole('link', { name: 'リンク' })
      expect(link).toHaveAttribute('href', 'https://example.com')
      expect(link.querySelector('bdi')).toHaveAttribute('dir', 'auto')
    })

    it(
      'コードブロックと通常テキストが混在するメッセージ',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const mixed = `説明文です。

\`\`\`python
print("hello")
\`\`\`

続きのテキスト。`
        const { container } = render(<ChatMarkdown>{mixed}</ChatMarkdown>)

        expect(screen.getByText('説明文です。')).toBeInTheDocument()
        expect(screen.getByText('続きのテキスト。')).toBeInTheDocument()

        await waitFor(() => expect(container.textContent).toContain('print("hello")'), {
          timeout: 10000,
        })
      }
    )

    it(
      'HTML 特殊文字を含むコードブロックが正しくエスケープされる',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const htmlCode = '```html\n<div class="container">\n  <span>text</span>\n</div>\n```'
        const { container } = render(<ChatMarkdown>{htmlCode}</ChatMarkdown>)

        await waitFor(
          () => {
            // コードブロック内の HTML 文字がそのまま表示される（エスケープされている）
            expect(container.textContent).toContain('<div')
            expect(container.textContent).toContain('<span>text</span>')
          },
          { timeout: 10000 }
        )
      }
    )
  })
})
