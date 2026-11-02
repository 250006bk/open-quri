import { act, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it } from 'vitest'

import { applyLocale } from '@/lib/i18n'
import QuestionCard from './QuestionCard'

afterEach(() => applyLocale('ja'))

describe('QuestionCard の自由記述回答', () => {
  it('方向を自動判定し、locale 切替後も draft と選択回答を保つ', () => {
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
    const answer = screen.getByRole('textbox')
    expect(answer).toHaveAttribute('dir', 'auto')
    expect(answer).toHaveAttribute('lang', '')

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
