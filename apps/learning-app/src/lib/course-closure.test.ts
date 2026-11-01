import { describe, expect, it } from 'vitest'
import { isCourseClosed } from './course-closure'

const now = new Date('2026-06-01T00:00:00Z')

describe('isCourseClosed', () => {
  it('closes_at が null なら終了予定なしとして継続中とみなす', () => {
    expect(isCourseClosed(null, now)).toBe(false)
  })

  it('closes_at が未指定でも継続中とみなす', () => {
    expect(isCourseClosed(undefined, now)).toBe(false)
  })

  it('closes_at が未来なら継続中とみなす', () => {
    expect(isCourseClosed('2026-06-01T00:00:01Z', now)).toBe(false)
  })

  it('closes_at が現在時刻と同じなら提供終了とみなす', () => {
    expect(isCourseClosed('2026-06-01T00:00:00Z', now)).toBe(true)
  })

  it('closes_at が過去なら提供終了とみなす', () => {
    expect(isCourseClosed('2026-05-31T23:59:59Z', now)).toBe(true)
  })
})
