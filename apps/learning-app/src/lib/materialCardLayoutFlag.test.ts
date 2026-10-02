import { describe, it, expect } from 'vitest'
import { isMaterialCardLayoutEnabled } from './materialCardLayoutFlag'

describe('isMaterialCardLayoutEnabled', () => {
  it('VITE_MATERIAL_CARD_LAYOUT_ENABLED 未設定 → false（既定で旧レイアウト）', () => {
    expect(isMaterialCardLayoutEnabled({})).toBe(false)
  })

  it("VITE_MATERIAL_CARD_LAYOUT_ENABLED='true' → true", () => {
    expect(isMaterialCardLayoutEnabled({ VITE_MATERIAL_CARD_LAYOUT_ENABLED: 'true' })).toBe(true)
  })

  it("'true' 以外の値（'1' や 'false'）→ false", () => {
    expect(isMaterialCardLayoutEnabled({ VITE_MATERIAL_CARD_LAYOUT_ENABLED: '1' })).toBe(false)
    expect(isMaterialCardLayoutEnabled({ VITE_MATERIAL_CARD_LAYOUT_ENABLED: 'false' })).toBe(false)
  })
})
