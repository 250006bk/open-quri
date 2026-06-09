import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import QuizResultScreen from './quiz-result-screen'
import type { components } from '@quri/contracts/types'

type QuizSessionResponse = components['schemas']['QuizSessionResponse']

const mockResult: QuizSessionResponse = {
  session_id: 'session-1',
  score: 7,
  total_questions: 10,
  total_elapsed_ms: 35000,
  answers: [
    {
      question_id: 'q-1',
      question_text: '問題1のテキスト',
      question_type: 'yes_no',
      is_skipped: false,
      is_correct: true,
      answer: 'yes',
      correct_answer: 'yes',
      explanation: '解説テキスト1',
      elapsed_ms: 3500,
      topics: [
        { slug: 'neural-networks', names: [{ locale: 'ja', name: 'ニューラルネットワーク' }] },
      ],
    },
    {
      question_id: 'q-2',
      question_text: '問題2のテキスト',
      question_type: 'yes_no',
      is_skipped: false,
      is_correct: false,
      answer: 'no',
      correct_answer: 'yes',
      explanation: null,
      elapsed_ms: 4000,
      topics: [{ slug: 'transformers', names: [{ locale: 'ja', name: 'Transformer' }] }],
    },
    {
      question_id: 'q-3',
      question_text: '問題3のテキスト',
      question_type: 'yes_no',
      is_skipped: true,
      is_correct: false,
      correct_answer: 'no',
      explanation: 'スキップ問題の解説',
      elapsed_ms: 2000,
      topics: [
        { slug: 'neural-networks', names: [{ locale: 'ja', name: 'ニューラルネットワーク' }] },
      ],
    },
  ],
  topic_scores: [
    {
      topic_slug: 'neural-networks',
      names: [{ locale: 'ja', name: 'ニューラルネットワーク' }],
      correct_count: 1,
      total_count: 2,
    },
    {
      topic_slug: 'transformers',
      names: [{ locale: 'ja', name: 'Transformer' }],
      correct_count: 0,
      total_count: 1,
    },
  ],
}

describe('QuizResultScreen', () => {
  it('スコアがパーセンテージで表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('70%')).toBeInTheDocument()
    expect(screen.getByText('7問正解 / 10問中')).toBeInTheDocument()
  })

  it('自己確認であることを示す「理解度チェックの結果」見出しを表示する', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('理解度チェックの結果')).toBeInTheDocument()
  })

  it('合計応答時間が表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText(/合計時間: 0:35/)).toBeInTheDocument()
  })

  it('トピック別の正答率が日本語名で表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    // ResultSummary はトピック名を日本語ローカライズ名で表示する
    expect(screen.getAllByText('ニューラルネットワーク').length).toBeGreaterThanOrEqual(1)
    expect(screen.getAllByText('Transformer').length).toBeGreaterThanOrEqual(1)
    expect(screen.getByText(/1\/2/)).toBeInTheDocument()
    expect(screen.getByText(/0\/1/)).toBeInTheDocument()
  })

  it('各回答カードが表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('問題1のテキスト')).toBeInTheDocument()
    expect(screen.getByText('問題2のテキスト')).toBeInTheDocument()
    expect(screen.getByText('問題3のテキスト')).toBeInTheDocument()
    // 正解/不正解はaria-labelで表現される
    expect(screen.getByLabelText('はい — あなたの回答、正解')).toBeInTheDocument()
    expect(screen.getByLabelText('いいえ — あなたの回答、不正解')).toBeInTheDocument()
  })

  it('「もう一度チェックする」ボタンで onRetry が呼ばれる', () => {
    const onRetry = vi.fn()
    render(<QuizResultScreen result={mockResult} onRetry={onRetry} onBack={vi.fn()} />)

    fireEvent.click(screen.getAllByRole('button', { name: 'もう一度チェックする' })[0])

    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('「講義に戻る」ボタンで onBack が呼ばれる', () => {
    const onBack = vi.fn()
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={onBack} />)

    fireEvent.click(screen.getAllByRole('button', { name: '講義に戻る' })[0])

    expect(onBack).toHaveBeenCalledTimes(1)
  })

  it('解説のある問題の本文が結果画面に表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('解説テキスト1')).toBeInTheDocument()
  })

  it('スキップ問題でも explanation が string なら本文が表示される', () => {
    render(<QuizResultScreen result={mockResult} onRetry={vi.fn()} onBack={vi.fn()} />)

    expect(screen.getByText('スキップ問題の解説')).toBeInTheDocument()
  })
})
