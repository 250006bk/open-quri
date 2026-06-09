import { create } from 'zustand'

export interface AnswerRecord {
  questionId: string
  answer: 'yes' | 'no' | null // null = スキップ
  elapsedMs: number
}

interface QuizState {
  currentIndex: number
  answers: Map<string, AnswerRecord>
  questionStartTime: number | null
  // actions
  startQuestion: () => void
  recordAnswer: (questionId: string, answer: 'yes' | 'no') => void
  skipQuestion: (questionId: string) => void
  nextQuestion: () => void
  reset: () => void
}

export const useQuizStore = create<QuizState>()((set, get) => ({
  currentIndex: 0,
  answers: new Map(),
  questionStartTime: null,

  startQuestion: () => {
    set({ questionStartTime: Date.now() })
  },

  recordAnswer: (questionId: string, answer: 'yes' | 'no') => {
    const { questionStartTime, answers } = get()
    const elapsedMs = questionStartTime != null ? Date.now() - questionStartTime : 0
    const newAnswers = new Map(answers)
    newAnswers.set(questionId, { questionId, answer, elapsedMs })
    set({ answers: newAnswers })
  },

  skipQuestion: (questionId: string) => {
    const { questionStartTime, answers } = get()
    const elapsedMs = questionStartTime != null ? Date.now() - questionStartTime : 0
    const newAnswers = new Map(answers)
    newAnswers.set(questionId, { questionId, answer: null, elapsedMs })
    set({ answers: newAnswers })
  },

  nextQuestion: () => {
    set((state) => ({ currentIndex: state.currentIndex + 1, questionStartTime: null }))
  },

  reset: () => {
    set({
      currentIndex: 0,
      answers: new Map(),
      questionStartTime: null,
    })
  },
}))
