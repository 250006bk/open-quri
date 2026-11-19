import { describe, it, expect, vi, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { CodeBlock } from './code-block'

// shiki codeToHtml の非同期ハイライトに十分な猶予（初回 highlighter ロード）
const HIGHLIGHT_TIMEOUT = 15000

describe('CodeBlock', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('表示', () => {
    it('コード本文が表示される', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      const { container } = render(<CodeBlock code="print(1)" language="python" />)
      await waitFor(
        () => {
          expect(container.textContent).toContain('print(1)')
        },
        { timeout: 10000 }
      )
    })

    it('ヘッダーに言語名が表示される', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      render(<CodeBlock code="const x = 1" language="typescript" />)
      const header = await screen.findByText('typescript')
      expect(header).toBeInTheDocument()
    })

    it(
      'language 未指定時はフォールバックテキストが表示される',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        render(<CodeBlock code="plain text" />)
        // fallback として chat_code_block_text が表示される
        const label = await screen.findByText(/コード|Code/)
        expect(label).toBeInTheDocument()
      }
    )

    it('複数行コードの全行が表示される', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      const { container } = render(<CodeBlock code="line1\nline2\nline3" language="javascript" />)
      await waitFor(
        () => {
          expect(container.textContent).toContain('line1')
          expect(container.textContent).toContain('line2')
          expect(container.textContent).toContain('line3')
        },
        { timeout: 10000 }
      )
    })

    it(
      '空文字列のコードでも chat-shiki クラス要素がレンダリングされる',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(<CodeBlock code="" language="python" />)
        // HighlighterCore の遅延ロードが完了するまで待つ
        await waitFor(
          () => {
            expect(container.querySelector('.chat-shiki')).toBeInTheDocument()
          },
          { timeout: 10000 }
        )
      }
    )

    // index.css の .chat-markdown pre:not(.shiki) が components レイヤーに入ったため
    // background / padding は utility が勝つが、margin: 0.75em 0 だけは utility が無く効いてしまう。
    // code-block-plain クラスで除外しないと、親の rounded-lg 枠の内側に上下の隙間が入る。
    it('ハイライター準備中の loading フォールバック pre に code-block-plain クラスが付く', () => {
      // render 直後（highlighter ロード完了前）は同期的に loading フォールバックが出る
      const { container } = render(<CodeBlock code="loading test" language="python" />)
      const pre = container.querySelector('pre')
      expect(pre).not.toBeNull()
      expect(pre).toHaveClass('code-block-plain')
    })

    // tsx/jsx は Shiki では typescript/javascript と別文法。
    // langs に明示追加しないと React コードが無ハイライトに落ちる（レビュー指摘の回帰防止）。
    it(
      'tsx コードがトークン分割されてハイライトされる',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(
          <CodeBlock code={'const App = () => <div>hello</div>'} language="tsx" />
        )
        await waitFor(
          () => {
            const tokenSpans = container.querySelectorAll('.shiki span[style*="--shiki-dark"]')
            expect(tokenSpans.length).toBeGreaterThan(1)
          },
          { timeout: 10000, interval: 300 }
        )
      }
    )

    it(
      'jsx コードがトークン分割されてハイライトされる',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(
          <CodeBlock code={'const App = () => <div>hello</div>'} language="jsx" />
        )
        await waitFor(
          () => {
            const tokenSpans = container.querySelectorAll('.shiki span[style*="--shiki-dark"]')
            expect(tokenSpans.length).toBeGreaterThan(1)
          },
          { timeout: 10000, interval: 300 }
        )
      }
    )

    // index.css のダークモード CSS は Shiki が出力する --shiki-dark / --shiki-dark-bg
    // 変数に依存する。defaultColor="light" でこれらが実在することを保証し、
    // 「ダークモードでハイライトが消える」CSS バグの再発を防ぐ。
    it(
      'Shiki 要素が --shiki-dark 変数を出力する（ダークモード CSS の前提）',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(<CodeBlock code="const x = 1" language="javascript" />)
        await waitFor(
          () => {
            const shiki = container.querySelector('.shiki')
            expect(shiki?.getAttribute('style') ?? '').toContain('--shiki-dark')
          },
          { timeout: 10000, interval: 300 }
        )
        const darkSpans = container.querySelectorAll('.shiki span[style*="--shiki-dark"]')
        expect(darkSpans.length).toBeGreaterThan(0)
      }
    )
  })

  describe('コピー機能', () => {
    it('コピーボタンが aria-label を持つ', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      const { container } = render(<CodeBlock code="const x = 1" language="typescript" />)
      await waitFor(() => expect(container.textContent).toContain('x'), { timeout: 10000 })

      // ヘッダー内のコピーボタンを aria-label で特定
      const button = screen.getByRole('button')
      expect(button).toHaveAttribute('aria-label')
    })

    it('コピーボタン押下でラベルが変化する', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      const user = userEvent.setup()
      const { container } = render(<CodeBlock code="code" language="typescript" />)

      await waitFor(() => expect(container.textContent).toContain('code'), { timeout: 10000 })
      const button = screen.getByRole('button')
      const initialLabel = button.getAttribute('aria-label')

      await user.click(button)
      const afterClickLabel = button.getAttribute('aria-label')
      expect(afterClickLabel).not.toBe(initialLabel)
      expect(afterClickLabel).toBeTruthy()

      await waitFor(
        () => {
          expect(button.getAttribute('aria-label')).toBe(initialLabel)
        },
        { timeout: 5000, interval: 500 }
      )
    })

    it('コピー中に再度押しても状態が破綻しない', { timeout: HIGHLIGHT_TIMEOUT }, async () => {
      const user = userEvent.setup()
      const { container } = render(<CodeBlock code="code" language="typescript" />)

      await waitFor(() => expect(container.textContent).toContain('code'), { timeout: 10000 })
      const button = screen.getByRole('button')
      const initialLabel = button.getAttribute('aria-label')

      await user.click(button)
      await user.click(button)
      await user.click(button)

      await waitFor(
        () => {
          expect(button.getAttribute('aria-label')).toBe(initialLabel)
        },
        { timeout: 5000, interval: 500 }
      )
    })

    it(
      '続けて押すと、最後に押してから2秒間はコピー済みの表示を保つ',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container } = render(<CodeBlock code="code" language="typescript" />)
        await waitFor(() => expect(container.textContent).toContain('code'), { timeout: 10000 })
        const button = screen.getByRole('button')
        const initialLabel = button.getAttribute('aria-label')

        vi.useFakeTimers()
        try {
          await act(async () => fireEvent.click(button))
          await act(() => vi.advanceTimersByTime(1500))
          await act(async () => fireEvent.click(button))
          await act(() => vi.advanceTimersByTime(1000))
          expect(button.getAttribute('aria-label')).not.toBe(initialLabel)

          await act(() => vi.advanceTimersByTime(1000))
          expect(button.getAttribute('aria-label')).toBe(initialLabel)
        } finally {
          vi.useRealTimers()
        }
      }
    )

    it(
      '画面から消えたら、表示を戻す待ち時間を残さない',
      { timeout: HIGHLIGHT_TIMEOUT },
      async () => {
        const { container, unmount } = render(<CodeBlock code="code" language="typescript" />)
        await waitFor(() => expect(container.textContent).toContain('code'), { timeout: 10000 })

        vi.useFakeTimers()
        try {
          await act(async () => fireEvent.click(screen.getByRole('button')))
          unmount()

          expect(vi.getTimerCount()).toBe(0)
        } finally {
          vi.useRealTimers()
        }
      }
    )
  })
})
