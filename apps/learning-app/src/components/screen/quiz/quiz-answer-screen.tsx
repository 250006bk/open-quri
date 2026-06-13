import { useMemo, useState } from 'react'
import { QuestionCard, QuizTimer, QuizProgressBar } from '@/features/quiz'
import type { QuizQuestionItem } from '@/features/quiz'
import { t } from '@/i18n/messages'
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
  // §事前合意 7 反映: 受験中の回答 state を保持したまま locale 切替で再 render する
  // ため `useLocaleStore` を直接購読する (AppShell の key={locale} で reset され
  // ないよう、QuizPage は AppShell 配下から外している)。
  const locale = useLocaleStore((s) => s.locale)
  const [selectedAnswers, setSelectedAnswers] = useState<string[]>([])
  const [timerKey, setTimerKey] = useState(0)
  const [timerFallback] = useState(() => Date.now())

  const timerStartedAt = questionStartTime ?? timerFallback

  const currentQuestion = questions[currentIndex]
  const isLastQuestion = currentIndex === questions.length - 1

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
              {t('quiz_answer_progress', { current: currentIndex + 1, total: questions.length })}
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
