import { describe, it, expect } from 'vitest'
import { isRecommendationsEnabled } from './featureFlags'

describe('isRecommendationsEnabled', () => {
  it('VITE_RECOMMENDATIONS_ENABLED 未設定 → false（既定で無効）', () => {
    expect(isRecommendationsEnabled({})).toBe(false)
  })

  it("VITE_RECOMMENDATIONS_ENABLED='true' → true", () => {
    expect(isRecommendationsEnabled({ VITE_RECOMMENDATIONS_ENABLED: 'true' })).toBe(true)
  })

  it("'true' 以外の値（'1' や 'false'）→ false", () => {
    expect(isRecommendationsEnabled({ VITE_RECOMMENDATIONS_ENABLED: '1' })).toBe(false)
    expect(isRecommendationsEnabled({ VITE_RECOMMENDATIONS_ENABLED: 'false' })).toBe(false)
  })
})
