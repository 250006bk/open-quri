import { describe, expect, it, vi } from 'vitest'

// 描画の例外は React が root の中で受け止めるので、ここでは描く処理そのものが投げた場合を作る
vi.mock('react-dom', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-dom')>()),
  flushSync: () => {
    throw new Error('描けない')
  },
}))

import { checkSlides } from './check-slides'

describe('checkSlides の後片付け', () => {
  it('スライドを描く途中で例外が出ても、画面の外に置いた要素を残さない', async () => {
    const before = document.body.childElementCount

    await expect(
      checkSlides('---\nmarp: true\ntheme: meridian\n---\n\n## 一枚目\n')
    ).rejects.toThrow('描けない')

    expect(document.body.childElementCount).toBe(before)
  })
})
