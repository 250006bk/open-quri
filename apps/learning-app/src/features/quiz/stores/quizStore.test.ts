import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest'
import { useQuizStore } from './quizStore'

describe('quizStore', () => {
  beforeEach(() => {
    useQuizStore.setState({
      currentIndex: 0,
      answers: new Map(),
      questionStartTime: null,
    })
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  describe('startQuestion', () => {
    it('questionStartTime を現在時刻に設定する', () => {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
      const { startQuestion } = useQuizStore.getState()

      startQuestion()

      expect(useQuizStore.getState().questionStartTime).toBe(
        new Date('2026-01-01T00:00:00.000Z').getTime()
      )
    })
  })

  describe('recordAnswer', () => {
    it('回答を記録し elapsed_ms を計算する', () => {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
      useQuizStore.getState().startQuestion()

      vi.setSystemTime(new Date('2026-01-01T00:00:05.000Z'))
      useQuizStore.getState().recordAnswer('q-1', 'yes')

      const answers = useQuizStore.getState().answers
      expect(answers.get('q-1')).toEqual({
        questionId: 'q-1',
        answer: 'yes',
        elapsedMs: 5000,
      })
    })

    it('startQuestion が呼ばれていない場合 elapsedMs は 0', () => {
      useQuizStore.getState().recordAnswer('q-1', 'yes')

      const answers = useQuizStore.getState().answers
      expect(answers.get('q-1')).toEqual({
        questionId: 'q-1',
        answer: 'yes',
        elapsedMs: 0,
      })
    })

    it('複数の回答を記録できる', () => {
      useQuizStore.getState().startQuestion()
      useQuizStore.getState().recordAnswer('q-1', 'yes')
      useQuizStore.getState().startQuestion()
      useQuizStore.getState().recordAnswer('q-2', 'no')

      const answers = useQuizStore.getState().answers
      expect(answers.size).toBe(2)
      expect(answers.get('q-1')?.answer).toBe('yes')
      expect(answers.get('q-2')?.answer).toBe('no')
    })
  })

  describe('skipQuestion', () => {
    it('startQuestion が呼ばれていない場合 elapsedMs は 0', () => {
      useQuizStore.getState().skipQuestion('q-1')

      const answers = useQuizStore.getState().answers
      expect(answers.get('q-1')).toEqual({
        questionId: 'q-1',
        answer: null,
        elapsedMs: 0,
      })
    })

    it('スキップした問題の answer は null', () => {
      vi.setSystemTime(new Date('2026-01-01T00:00:00.000Z'))
      useQuizStore.getState().startQuestion()

      vi.setSystemTime(new Date('2026-01-01T00:00:03.000Z'))
      useQuizStore.getState().skipQuestion('q-1')

      const answers = useQuizStore.getState().answers
      expect(answers.get('q-1')).toEqual({
        questionId: 'q-1',
        answer: null,
        elapsedMs: 3000,
      })
    })
  })

  describe('nextQuestion', () => {
    it('currentIndex をインクリメントする', () => {
      expect(useQuizStore.getState().currentIndex).toBe(0)

      useQuizStore.getState().nextQuestion()

      expect(useQuizStore.getState().currentIndex).toBe(1)
    })

    it('nextQuestion を呼ぶと questionStartTime がリセットされる', () => {
      useQuizStore.getState().startQuestion()
      expect(useQuizStore.getState().questionStartTime).not.toBeNull()

      useQuizStore.getState().nextQuestion()

      expect(useQuizStore.getState().questionStartTime).toBeNull()
    })

    it('複数回呼ぶと currentIndex が増加する', () => {
      useQuizStore.getState().nextQuestion()
      useQuizStore.getState().nextQuestion()
      useQuizStore.getState().nextQuestion()

      expect(useQuizStore.getState().currentIndex).toBe(3)
    })
  })

  describe('reset', () => {
    it('全ての状態を初期値に戻す', () => {
      useQuizStore.getState().startQuestion()
      useQuizStore.getState().recordAnswer('q-1', 'yes')
      useQuizStore.getState().nextQuestion()

      useQuizStore.getState().reset()

      const state = useQuizStore.getState()
      expect(state.currentIndex).toBe(0)
      expect(state.answers.size).toBe(0)
      expect(state.questionStartTime).toBeNull()
    })
  })
})
