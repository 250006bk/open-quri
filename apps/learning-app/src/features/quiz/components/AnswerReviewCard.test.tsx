import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import AnswerReviewCard from './AnswerReviewCard'

const defaultProps = {
  questionNumber: 1,
  questionText: 'テスト問題',
  topics: [{ slug: 'topic-1', names: [{ locale: 'ja' as const, name: 'トピック1' }] }],
  isCorrect: true,
  userAnswer: 'yes',
  correctAnswer: 'yes',
  explanation: null,
}

describe('AnswerReviewCard', () => {
  it('問題文と解説に同じ選択済み翻訳言語を適用する', () => {
    const question = '42: سؤال باللغة العربية'
    const explanation = 'https://example.com شرح الإجابة'
    render(
      <AnswerReviewCard
        {...defaultProps}
        questionText={question}
        explanation={explanation}
        contentLocale="ar"
      />
    )

    expect(screen.getByText(question)).toHaveAttribute('lang', 'ar')
    expect(screen.getByText(question)).toHaveAttribute('dir', 'rtl')
    expect(screen.getByText(explanation)).toHaveAttribute('lang', 'ar')
    expect(screen.getByText(explanation)).toHaveAttribute('dir', 'rtl')
  })

  it('正答時、ユーザーの選択肢にaria-labelが設定される', () => {
    render(<AnswerReviewCard {...defaultProps} />)
    expect(screen.getByLabelText('はい — あなたの回答、正解')).toBeInTheDocument()
  })

  it('誤答時、ユーザーの選択肢と正解にaria-labelが設定される', () => {
    render(
      <AnswerReviewCard {...defaultProps} isCorrect={false} userAnswer="no" correctAnswer="yes" />
    )
    expect(screen.getByLabelText('いいえ — あなたの回答、不正解')).toBeInTheDocument()
    expect(screen.getByLabelText('はい — 正解')).toBeInTheDocument()
  })

  it('正答時、非選択の選択肢はデフォルトのaria-labelのみ', () => {
    render(<AnswerReviewCard {...defaultProps} />)
    expect(screen.getByLabelText('いいえ')).toBeInTheDocument()
  })

  it('正解バッジが表示される', () => {
    render(<AnswerReviewCard {...defaultProps} />)
    expect(screen.getByText('正解')).toBeInTheDocument()
  })

  it('不正解バッジが表示される', () => {
    render(
      <AnswerReviewCard {...defaultProps} isCorrect={false} userAnswer="no" correctAnswer="yes" />
    )
    expect(screen.getByText('不正解')).toBeInTheDocument()
  })

  it('スキップバッジが表示される', () => {
    render(<AnswerReviewCard {...defaultProps} isCorrect={false} userAnswer={null} />)
    expect(screen.getByText('スキップ')).toBeInTheDocument()
  })

  it('トピック名が表示される', () => {
    render(<AnswerReviewCard {...defaultProps} />)
    expect(screen.getByText('トピック1')).toBeInTheDocument()
  })

  it('問題番号と問題文が表示される', () => {
    render(<AnswerReviewCard {...defaultProps} />)
    expect(screen.getByText('問1')).toBeInTheDocument()
    expect(screen.getByText('テスト問題')).toBeInTheDocument()
  })

  it('正解時、explanation が string なら見出しと本文が表示される', () => {
    render(<AnswerReviewCard {...defaultProps} explanation="正解時の解説本文" />)
    expect(screen.getByText('解説')).toBeInTheDocument()
    expect(screen.getByText('正解時の解説本文')).toBeInTheDocument()
  })

  it('explanation が null のとき、解説の見出しは表示されない', () => {
    render(<AnswerReviewCard {...defaultProps} explanation={null} />)
    expect(screen.queryByText('解説')).not.toBeInTheDocument()
  })

  it('不正解時でも explanation が string なら表示される', () => {
    render(
      <AnswerReviewCard
        {...defaultProps}
        isCorrect={false}
        userAnswer="no"
        correctAnswer="yes"
        explanation="不正解時の解説本文"
      />
    )
    expect(screen.getByText('解説')).toBeInTheDocument()
    expect(screen.getByText('不正解時の解説本文')).toBeInTheDocument()
  })

  it('スキップ時 (userAnswer=null) でも explanation が string なら表示される', () => {
    render(
      <AnswerReviewCard
        {...defaultProps}
        isCorrect={false}
        userAnswer={null}
        explanation="スキップ時の解説本文"
      />
    )
    expect(screen.getByText('解説')).toBeInTheDocument()
    expect(screen.getByText('スキップ時の解説本文')).toBeInTheDocument()
  })
})
