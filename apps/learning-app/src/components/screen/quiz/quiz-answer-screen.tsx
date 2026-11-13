import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { QuestionCard, QuizTimer, QuizProgressBar } from '@/features/quiz'
import type { QuizQuestionItem } from '@/features/quiz'
import { useTranslation } from '@/i18n/messages'
import { useLocaleStore } from '@/stores/localeStore'
import { resolveTopicName } from '@/lib/i18n'

interface QuizAnswerScreenProps {
  questions: QuizQuestionItem[]
  currentIndex: number
  questionStartTime: number | null
  answeredQuestionIds: string[]
  onRecordAnswer: (questionId: string, answer: 'yes' | 'no') => void
  onSkipQuestion: (questionId: string) => void
  onNextQuestion: () => void
  onStartQuestion: () => void
  onComplete: () => void
}

// 翻訳文の前後を各言語の語順で保ち、数字と区切りだけをLTRで分離する。
const CURRENT_PROGRESS_MARKER = '\uE000quiz-current\uE001'
const TOTAL_PROGRESS_MARKER = '\uE000quiz-total\uE001'

function renderQuizProgressMessage(
  template: string,
  current: number,
  total: number,
  fallback: string
): ReactNode {
  const currentPosition = template.indexOf(CURRENT_PROGRESS_MARKER)
  const totalPosition = template.indexOf(TOTAL_PROGRESS_MARKER)

  if (currentPosition < 0 || totalPosition < 0) return fallback

  const currentIsFirst = currentPosition < totalPosition
  const firstPosition = Math.min(currentPosition, totalPosition)
  const secondPosition = Math.max(currentPosition, totalPosition)
  const firstMarker = currentIsFirst ? CURRENT_PROGRESS_MARKER : TOTAL_PROGRESS_MARKER
  const secondMarker = currentIsFirst ? TOTAL_PROGRESS_MARKER : CURRENT_PROGRESS_MARKER
  const firstValue = currentIsFirst ? current : total
  const secondValue = currentIsFirst ? total : current

  return (
    <>
      {template.slice(0, firstPosition)}
      <bdi dir="ltr">
        {firstValue}
        {template.slice(firstPosition + firstMarker.length, secondPosition)}
        {secondValue}
      </bdi>
      {template.slice(secondPosition + secondMarker.length)}
    </>
  )
}

export default function QuizAnswerScreen({
  questions,
  currentIndex,
  questionStartTime,
  answeredQuestionIds,
  onRecordAnswer,
  onSkipQuestion,
  onNextQuestion,
  onStartQuestion,
  onComplete,
}: QuizAnswerScreenProps) {
  const t = useTranslation()
  // トピック名は表示 UI の翻訳とは別に、設定された display locale で解決する。
  const locale = useLocaleStore((s) => s.locale)
  const [selectedAnswers, setSelectedAnswers] = useState<string[]>([])
  const [timerKey, setTimerKey] = useState(0)
  const [timerFallback] = useState(() => Date.now())

  const timerStartedAt = questionStartTime ?? timerFallback

  const currentQuestion = questions[currentIndex]
  const isLastQuestion = currentIndex === questions.length - 1
  const progressTemplate = t('quiz_answer_progress', {
    current: CURRENT_PROGRESS_MARKER,
    total: TOTAL_PROGRESS_MARKER,
  })
  const progressFallback = t('quiz_answer_progress', {
    current: currentIndex + 1,
    total: questions.length,
  })

  const prepareNextQuestion = () => {
    setSelectedAnswers([])
    setTimerKey((k) => k + 1)
    onStartQuestion()
  }

  const answeredIndices = useMemo(
    () =>
      new Set(
        answeredQuestionIds
          .map((id) => questions.findIndex((q) => q.id === id))
          .filter((i) => i >= 0)
      ),
    [answeredQuestionIds, questions]
  )

  const advanceOrComplete = () => {
    if (isLastQuestion) {
      onComplete()
    } else {
      onNextQuestion()
      prepareNextQuestion()
    }
  }

  const handleAnswer = () => {
    if (!currentQuestion || selectedAnswers.length === 0) return
    // QuestionCard が yes_no 問題に対して 'yes' | 'no' のみを selectedAnswers に入れることを保証している
    onRecordAnswer(currentQuestion.id, selectedAnswers[0] as 'yes' | 'no')
    advanceOrComplete()
  }

  const handleSkip = () => {
    if (!currentQuestion) return
    onSkipQuestion(currentQuestion.id)
    advanceOrComplete()
  }

  if (!currentQuestion) return null

  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mx-auto flex min-h-full w-full max-w-2xl flex-col justify-center">
        <QuestionCard
          questionNumber={currentIndex + 1}
          questionType={currentQuestion.question_type}
          questionText={currentQuestion.question_text}
          contentLocale={currentQuestion.locale}
          topicName={
            currentQuestion.topics[0] != null
              ? (resolveTopicName(
                  currentQuestion.topics[0].names,
                  locale,
                  currentQuestion.topics[0].slug
                ) ?? undefined)
              : undefined
          }
          selectedAnswers={selectedAnswers}
          onAnswerChange={setSelectedAnswers}
          onConfirm={handleAnswer}
          confirmDisabled={selectedAnswers.length === 0}
          onSkip={handleSkip}
        />

        {/* 進捗: タイマー（左）+ 進捗数 + プログレスドット（右） */}
        <div className="mt-4 flex items-center justify-between px-2">
          <QuizTimer key={timerKey} startedAt={timerStartedAt} />
          <div className="flex items-center gap-3">
            <span className="text-sm text-muted-foreground">
              {renderQuizProgressMessage(
                progressTemplate,
                currentIndex + 1,
                questions.length,
                progressFallback
              )}
            </span>
            <QuizProgressBar
              total={questions.length}
              answeredIndices={answeredIndices}
              currentIndex={currentIndex}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
