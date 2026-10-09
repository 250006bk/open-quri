import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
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

  describe('問題の出典', () => {
    const source = {
      material_id: 'mat-1',
      document_id: 'doc-en',
      revision_id: 'rev-1',
      page_number: 3,
      title: 'Lecture slides',
      excerpt: 'A neural network is …',
    }

    it('固定された言語版の出典を、タイトルとページつきで開ける', () => {
      const onSourceClick = vi.fn()
      render(<AnswerReviewCard {...defaultProps} source={source} onSourceClick={onSourceClick} />)

      fireEvent.click(screen.getByRole('button', { name: /Lecture slides/ }))

      expect(screen.getByText('p.3')).toBeInTheDocument()
      expect(onSourceClick).toHaveBeenCalledWith(source)
    })

    it('元の言語版が削除された出典は記録なしと表示し、開く導線を出さない', () => {
      render(
        <AnswerReviewCard
          {...defaultProps}
          source={{ ...source, material_id: null, document_id: null }}
          onSourceClick={vi.fn()}
        />
      )

      expect(screen.getByText('出典の記録なし')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: /Lecture slides/ })).not.toBeInTheDocument()
    })

    it('出典を返さない問題（旧サーバー・出典なし）では何も表示しない', () => {
      render(<AnswerReviewCard {...defaultProps} />)

      expect(screen.queryByText('出典の記録なし')).not.toBeInTheDocument()
      expect(screen.queryByText('出典')).not.toBeInTheDocument()
    })
  })
})
