import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useInstructorQuestionCoachmarkStore } from './instructorQuestionCoachmarkStore'

const STORAGE_KEY = 'quri-instructor-question-coachmark'

describe('instructorQuestionCoachmarkStore', () => {
  beforeEach(() => {
    useInstructorQuestionCoachmarkStore.persist.clearStorage()
    useInstructorQuestionCoachmarkStore.setState({ dismissed: false })
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('初期状態では未 dismiss（コーチマークを出してよい）', () => {
    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(false)
  })

  it('dismiss で二度と出さない状態になる', () => {
    useInstructorQuestionCoachmarkStore.getState().dismiss()
    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(true)
  })

  it('複数回 dismiss しても状態は変わらない（参照も変えない）', () => {
    const { dismiss } = useInstructorQuestionCoachmarkStore.getState()
    dismiss()
    const first = useInstructorQuestionCoachmarkStore.getState()
    dismiss()
    expect(useInstructorQuestionCoachmarkStore.getState()).toBe(first)
  })

  it('dismiss を保存し、再読み込み相当の hydration 後も復元する', async () => {
    useInstructorQuestionCoachmarkStore.getState().dismiss()
    const persisted = window.localStorage.getItem(STORAGE_KEY)
    expect(JSON.parse(persisted ?? '{}').state.dismissed).toBe(true)

    useInstructorQuestionCoachmarkStore.setState({ dismissed: false })
    window.localStorage.setItem(STORAGE_KEY, persisted!)
    await useInstructorQuestionCoachmarkStore.persist.rehydrate()

    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(true)
  })

  it('保存に失敗しても dismiss 操作とメモリ上の非表示を継続する', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota exceeded', 'QuotaExceededError')
    })

    expect(() => useInstructorQuestionCoachmarkStore.getState().dismiss()).not.toThrow()
    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(true)
  })

  it('保存値を読めなくても hydration を継続して初期状態を保つ', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('access denied', 'SecurityError')
    })

    await expect(useInstructorQuestionCoachmarkStore.persist.rehydrate()).resolves.toBeUndefined()
    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(false)
  })

  it('構造が不正な保存値を dismiss 済みとして扱わない', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ state: { dismissed: 'yes' }, version: 0 })
    )

    await useInstructorQuestionCoachmarkStore.persist.rehydrate()

    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(false)
  })

  it('壊れたJSONを読み込んでも初期状態を保つ', async () => {
    window.localStorage.setItem(STORAGE_KEY, '{broken')

    await expect(useInstructorQuestionCoachmarkStore.persist.rehydrate()).resolves.toBeUndefined()
    expect(useInstructorQuestionCoachmarkStore.getState().dismissed).toBe(false)
  })
})
