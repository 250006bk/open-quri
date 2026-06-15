import { describe, it, expect, vi } from 'vitest'
import { render, waitFor } from '@testing-library/react'

// createHighlighterCore の失敗をシミュレートするため shiki/core をモックする。
vi.mock('shiki/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('shiki/core')>()
  return {
    ...actual,
    createHighlighterCore: vi.fn(actual.createHighlighterCore),
  }
})

// shiki/engine/javascript は実体を使う（createJavaScriptRegexEngine はプレーン）。

import { createHighlighterCore } from 'shiki/core'
import { CodeBlock } from './code-block'

const HIGHLIGHT_TIMEOUT = 15000

// code-block.tsx はモジュールレベルで highlighterPromise をキャッシュする。
// reject された Promise がキャッシュに残ると、以降すべての CodeBlock が
// 永久にプレーン表示になる（レビュー指摘の回帰防止）。
describe('CodeBlock — ハイライター生成失敗時のフォールバックと再試行', () => {
  it(
    '生成失敗時はプレーン表示に degrade し、次のマウントで再試行してハイライトが復活する',
    { timeout: HIGHLIGHT_TIMEOUT },
    async () => {
      const mocked = vi.mocked(createHighlighterCore)
      // 1回目: 失敗させる（ネットワーク断などで言語チャンクのロードに失敗した状況）
      mocked.mockRejectedValueOnce(new Error('chunk load failed'))

      // --- 1回目のマウント: 失敗 → プレーンフォールバックに degrade ---
      const first = render(<CodeBlock code="const x = 1" language="javascript" />)
      await waitFor(() => {
        expect(mocked).toHaveBeenCalledTimes(1)
      })
      // ハイライトは出ず、プレーン pre（code-block-plain）のままコードは読める
      await waitFor(() => {
        const pre = first.container.querySelector('pre.code-block-plain')
        expect(pre).not.toBeNull()
        expect(pre?.textContent).toContain('const x = 1')
      })
      expect(first.container.querySelector('.shiki')).toBeNull()
      first.unmount()

      // --- 2回目のマウント: キャッシュがリセットされ再試行 → ハイライト成功 ---
      const second = render(<CodeBlock code="const x = 1" language="javascript" />)
      await waitFor(
        () => {
          // 失敗 Promise がキャッシュされたままなら呼び出し回数は 1 のまま
          expect(mocked.mock.calls.length).toBeGreaterThanOrEqual(2)
          expect(second.container.querySelector('.shiki')).not.toBeNull()
        },
        { timeout: 10000, interval: 300 }
      )
    }
  )
})
