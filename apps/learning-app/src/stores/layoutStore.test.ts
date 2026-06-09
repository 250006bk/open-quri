import { describe, it, expect, beforeEach } from 'vitest'
import { useLayoutStore } from './layoutStore'

describe('layoutStore', () => {
  beforeEach(() => {
    useLayoutStore.setState({ chatOpen: false })
  })

  describe('setChatOpen', () => {
    it('true を設定すると chatOpen が true になる', () => {
      useLayoutStore.getState().setChatOpen(true)
      expect(useLayoutStore.getState().chatOpen).toBe(true)
    })

    it('false を設定すると chatOpen が false になる', () => {
      useLayoutStore.setState({ chatOpen: true })
      useLayoutStore.getState().setChatOpen(false)
      expect(useLayoutStore.getState().chatOpen).toBe(false)
    })
  })

  describe('toggleChat', () => {
    it('false → true にトグルする', () => {
      useLayoutStore.getState().toggleChat()
      expect(useLayoutStore.getState().chatOpen).toBe(true)
    })

    it('true → false にトグルする', () => {
      useLayoutStore.setState({ chatOpen: true })
      useLayoutStore.getState().toggleChat()
      expect(useLayoutStore.getState().chatOpen).toBe(false)
    })
  })
})
