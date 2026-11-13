import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { applyLocale } from '@/lib/i18n'
import QuestionCard from './QuestionCard'

afterEach(() => applyLocale('ja'))

describe('QuestionCard の問題文表示', () => {
  it('問題文の翻訳言語に従って右から左に表示し、旧 API では自動判定する', () => {
    const text = 'https://example.com تقرير السؤال 42'
    const { rerender } = render(
      <QuestionCard
        questionNumber={1}
        questionType="yes_no"
        questionText={text}
        contentLocale="ar"
        selectedAnswers={[]}
        onAnswerChange={() => {}}
      />
    )

    expect(screen.getByText(text)).toHaveAttribute('lang', 'ar')
    expect(screen.getByText(text)).toHaveAttribute('dir', 'rtl')

    rerender(
      <QuestionCard
        questionNumber={1}
        questionType="yes_no"
        questionText={text}
        selectedAnswers={[]}
        onAnswerChange={() => {}}
      />
    )
    expect(screen.getByText(text)).toHaveAttribute('lang', '')
    expect(screen.getByText(text)).toHaveAttribute('dir', 'auto')
  })

  it('自由記述の入力値を locale 切替後も保持する', () => {
    function QuizQuestion() {
      const [textAnswer, setTextAnswer] = useState('سؤال English (42)')
      return (
        <QuestionCard
          questionNumber={1}
          questionType="text"
          questionText="Question text is sourced elsewhere"
          selectedAnswers={[]}
          textAnswer={textAnswer}
          onAnswerChange={() => {}}
          onTextChange={setTextAnswer}
        />
      )
    }

    render(<QuizQuestion />)
    act(() => applyLocale('ar'))
    expect(screen.getByRole('textbox')).toHaveValue('سؤال English (42)')
    act(() => applyLocale('ja'))
    expect(screen.getByRole('textbox')).toHaveValue('سؤال English (42)')
  })

  it('locale の切替と rollback 後も選択回答を保つ', () => {
    function QuizQuestion() {
      const [selectedAnswers, setSelectedAnswers] = useState(['yes'])
      return (
        <>
          <output data-testid="selected-answers">{selectedAnswers.join(',')}</output>
          <QuestionCard
            questionNumber={1}
            questionType="yes_no"
            questionText="Question text is sourced elsewhere"
            selectedAnswers={selectedAnswers}
            onAnswerChange={setSelectedAnswers}
          />
        </>
      )
    }

    render(<QuizQuestion />)
    act(() => applyLocale('ar'))
    act(() => applyLocale('ja'))
    expect(screen.getByTestId('selected-answers')).toHaveTextContent('yes')
    fireEvent.click(screen.getByRole('button', { name: 'はい' }))

    expect(screen.getByTestId('selected-answers')).toBeEmptyDOMElement()
  })
})
