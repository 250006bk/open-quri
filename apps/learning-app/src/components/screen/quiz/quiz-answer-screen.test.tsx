import { beforeEach, describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent } from '@testing-library/react'
import QuizAnswerScreen from './quiz-answer-screen'
import { applyLocale } from '@/lib/i18n'

const quizProgressTranslation = vi.hoisted(() => ({
  custom: null as { template: string; markerTemplate?: string } | null,
}))

vi.mock('@/i18n/messages', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/i18n/messages')>()
  return {
    ...actual,
    useTranslation: () => {
      const translate = actual.useTranslation()
      return (key, params) => {
        const custom = quizProgressTranslation.custom
        if (key !== 'quiz_answer_progress' || custom === null) {
          return translate(key, params)
        }

        const template =
          typeof params?.current === 'string'
            ? (custom.markerTemplate ?? custom.template)
            : custom.template
        return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
          Object.prototype.hasOwnProperty.call(params ?? {}, name)
            ? String(params?.[name])
            : placeholder
        )
      }
    },
  }
})

const mockQuestions = [
  {
    id: 'q-1',
    question_text: '問題1のテキスト',
    question_type: 'yes_no' as const,
    topics: [{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }],
  },
  {
    id: 'q-2',
    question_text: '問題2のテキスト',
    question_type: 'yes_no' as const,
    topics: [{ slug: 'topic-b', names: [{ locale: 'ja', name: 'トピックB' }] }],
  },
  {
    id: 'q-3',
    question_text: '問題3のテキスト',
    question_type: 'yes_no' as const,
    topics: [{ slug: 'topic-a', names: [{ locale: 'ja', name: 'トピックA' }] }],
  },
]

function renderScreen(overrides: Partial<Parameters<typeof QuizAnswerScreen>[0]> = {}) {
  const props = {
    questions: mockQuestions,
    currentIndex: 0,
    questionStartTime: null,
    answeredQuestionIds: [] as string[],
    onRecordAnswer: vi.fn(),
    onSkipQuestion: vi.fn(),
    onNextQuestion: vi.fn(),
    onStartQuestion: vi.fn(),
    onComplete: vi.fn(),
    ...overrides,
  }
  render(<QuizAnswerScreen {...props} />)
  return props
}

describe('QuizAnswerScreen', () => {
  beforeEach(() => {
    quizProgressTranslation.custom = null
    applyLocale('ja')
  })

  describe('回答フロー', () => {
    it('currentIndex に対応する問題が表示される', () => {
      renderScreen({ currentIndex: 0 })

      expect(screen.getByText('問題1のテキスト')).toBeInTheDocument()
    })

    it('回答を選択するまで「回答」ボタンが disabled', () => {
      renderScreen()

      expect(screen.getByRole('button', { name: '回答' })).toBeDisabled()
    })

    it('回答を選択すると「回答」ボタンが有効になる', () => {
      renderScreen()

      fireEvent.click(screen.getByText('はい'))

      expect(screen.getByRole('button', { name: '回答' })).not.toBeDisabled()
    })

    it('locale 切替後も選択中の回答を保持する', () => {
      const props = renderScreen()

      fireEvent.click(screen.getByRole('button', { name: 'はい' }))
      act(() => applyLocale('en'))

      fireEvent.click(screen.getByRole('button', { name: 'Answer' }))
      expect(props.onRecordAnswer).toHaveBeenCalledWith('q-1', 'yes')
    })

    it('「回答」ボタンを押すと onRecordAnswer と onNextQuestion が呼ばれる', () => {
      const props = renderScreen()

      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))

      expect(props.onRecordAnswer).toHaveBeenCalledWith('q-1', 'yes')
      expect(props.onNextQuestion).toHaveBeenCalledTimes(1)
      expect(props.onStartQuestion).toHaveBeenCalledTimes(1)
    })

    it('最後の問題に回答すると onComplete が呼ばれる', () => {
      const singleQuestion = [mockQuestions[0]]
      const props = renderScreen({ questions: singleQuestion })

      fireEvent.click(screen.getByText('はい'))
      fireEvent.click(screen.getByRole('button', { name: '回答' }))

      expect(props.onRecordAnswer).toHaveBeenCalledWith('q-1', 'yes')
      expect(props.onComplete).toHaveBeenCalledTimes(1)
      expect(props.onNextQuestion).not.toHaveBeenCalled()
    })
  })

  describe('スキップフロー', () => {
    it('「スキップ」ボタンを押すと onSkipQuestion と onNextQuestion が呼ばれる', () => {
      const props = renderScreen()

      fireEvent.click(screen.getByRole('button', { name: 'スキップ' }))

      expect(props.onSkipQuestion).toHaveBeenCalledWith('q-1')
      expect(props.onNextQuestion).toHaveBeenCalledTimes(1)
      expect(props.onStartQuestion).toHaveBeenCalledTimes(1)
    })

    it('最後の問題をスキップすると onComplete が呼ばれる', () => {
      const singleQuestion = [mockQuestions[0]]
      const props = renderScreen({ questions: singleQuestion })

      fireEvent.click(screen.getByRole('button', { name: 'スキップ' }))

      expect(props.onSkipQuestion).toHaveBeenCalledWith('q-1')
      expect(props.onComplete).toHaveBeenCalledTimes(1)
      expect(props.onNextQuestion).not.toHaveBeenCalled()
    })
  })

  describe('トピック表示', () => {
    it('日本語トピック名がバッジとして表示される', () => {
      renderScreen()

      expect(screen.getByText('トピックA')).toBeInTheDocument()
    })

    it('currentIndex=1 のとき2問目のトピック名が表示される', () => {
      renderScreen({ currentIndex: 1 })

      expect(screen.getByText('トピックB')).toBeInTheDocument()
    })
  })

  describe('フッター', () => {
    it('経過時間とプログレスドットがフッターに表示される', () => {
      renderScreen()

      expect(screen.getByText(/経過時間:/)).toBeInTheDocument()
      const dots = screen.getAllByLabelText(/^問題 \d+/)
      expect(dots).toHaveLength(3)
    })

    it('進捗数が表示される', () => {
      renderScreen()

      expect(screen.getByText('1 / 3').closest('span')).toHaveTextContent('1 / 3問')
    })

    it('currentIndex=1 のとき進捗数が更新される', () => {
      renderScreen({ currentIndex: 1 })

      expect(screen.getByText('2 / 3').closest('span')).toHaveTextContent('2 / 3問')
    })

    it('翻訳で合計数が先に来る場合も表示順と数字の対応を保つ', () => {
      quizProgressTranslation.custom = { template: '{total}問中 {current}問目' }
      renderScreen()

      const isolatedProgress = screen.getByText('3問中 1')
      expect(isolatedProgress).toHaveAttribute('dir', 'ltr')
      expect(isolatedProgress.closest('span')).toHaveTextContent('3問中 1問目')
    })

    it('翻訳文からマーカーを検出できない場合は通常の翻訳を表示する', () => {
      quizProgressTranslation.custom = {
        template: '{current} / {total}問',
        markerTemplate: '進捗',
      }
      renderScreen()

      const progress = screen.getByText('1 / 3問')
      expect(progress.querySelector('bdi')).toBeNull()
    })
  })
})
