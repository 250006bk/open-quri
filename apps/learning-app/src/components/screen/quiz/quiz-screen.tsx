import { Button } from '@quri/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import QuizStartScreen from './quiz-start-screen'
import QuizAnswerScreen from './quiz-answer-screen'
import QuizResultScreen from './quiz-result-screen'
import type { QuizQuestionItem } from '@/features/quiz'
import { QuizInsufficientQuestionsScreen, QuizNotFoundScreen } from './quiz-error-screen'
import ErrorFallback from '@/components/ErrorFallback'
import type { QuizResultData } from './quiz-result-screen'
import { useTranslation } from '@/i18n/messages'

// --- QuizView discriminated union ---

export type QuizView =
  | { kind: 'loading' }
  | { kind: 'insufficientQuestions'; onBack: () => void }
  | { kind: 'notFound'; onBack: () => void }
  | { kind: 'unexpectedError'; message: string; onRetry: () => void }
  | {
      kind: 'start'
      lectureTitle: string
      lectureTitleLocale?: string
      questionCount: number
      onStart: () => void
      onBack: () => void
    }
  | {
      kind: 'answering'
      questions: QuizQuestionItem[]
      currentIndex: number
      questionStartTime: number | null
      answeredQuestionIds: string[]
      onRecordAnswer: (questionId: string, answer: 'yes' | 'no') => void
      onSkipQuestion: (questionId: string) => void
      onNextQuestion: () => void
      onStartQuestion: () => void
      onComplete: () => void
      abortDialogOpen: boolean
      onAbortConfirm: () => void
      onAbortCancel: () => void
    }
  | { kind: 'submitting' }
  | {
      kind: 'submitError'
      errorType: 'validation' | 'not_found' | 'network' | 'disabled'
      message: string
      onRetry?: () => void
      onNavigate?: () => void
      onClose: () => void
    }
  | {
      kind: 'result'
      result: QuizResultData
      onRetry: () => void
      onBack: () => void
    }

export type QuizScreenProps = {
  /** ImmersiveLayout の×ボタン（view ごとに QuizPage が適切なハンドラを渡す） */
  onClose: () => void
  view: QuizView
}

function QuizScreenContent({ view }: { view: QuizView }) {
  const t = useTranslation()
  switch (view.kind) {
    case 'loading':
      return (
        <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
          {t('common_loading')}
        </div>
      )
    case 'insufficientQuestions':
      return <QuizInsufficientQuestionsScreen onBack={view.onBack} />
    case 'notFound':
      return <QuizNotFoundScreen onBack={view.onBack} />
    case 'unexpectedError':
      return <ErrorFallback error={new Error(view.message)} resetErrorBoundary={view.onRetry} />
    case 'start':
      return (
        <QuizStartScreen
          questionCount={view.questionCount}
          lectureTitle={view.lectureTitle}
          lectureTitleLocale={view.lectureTitleLocale}
          onStart={view.onStart}
          onBack={view.onBack}
        />
      )
    case 'answering':
      return (
        <QuizAnswerScreen
          questions={view.questions}
          currentIndex={view.currentIndex}
          questionStartTime={view.questionStartTime}
          answeredQuestionIds={view.answeredQuestionIds}
          onRecordAnswer={view.onRecordAnswer}
          onSkipQuestion={view.onSkipQuestion}
          onNextQuestion={view.onNextQuestion}
          onStartQuestion={view.onStartQuestion}
          onComplete={view.onComplete}
        />
      )
    case 'submitting':
      return (
        <div className="flex h-full items-center justify-center">
          <p className="text-sm text-muted-foreground">{t('quiz_submit_grading')}</p>
        </div>
      )
    case 'submitError':
      return null
    case 'result':
      return <QuizResultScreen result={view.result} onRetry={view.onRetry} onBack={view.onBack} />
  }
}

/**
 * 理解度テスト画面 — ImmersiveLayout ベースのフルスクリーンレイアウト。
 * Presentational component: QuizPage が組み立てた view state を描画する。
 */
export function QuizScreen({ onClose, view }: QuizScreenProps) {
  const t = useTranslation()
  return (
    <ImmersiveLayout onClose={onClose}>
      <div className="h-full">
        <QuizScreenContent view={view} />
      </div>

      {/* 中断確認ダイアログ（answering phase のみ） */}
      {view.kind === 'answering' && (
        <Dialog open={view.abortDialogOpen} onOpenChange={view.onAbortCancel}>
          <DialogContent showCloseButton={false}>
            <DialogHeader>
              <DialogTitle>{t('quiz_abort_dialog_title')}</DialogTitle>
              <DialogDescription>{t('quiz_abort_dialog_description')}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="outline" onClick={view.onAbortCancel}>
                {t('quiz_abort_continue')}
              </Button>
              <Button variant="destructive" onClick={view.onAbortConfirm}>
                {t('quiz_abort_confirm')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      {/* 送信エラーダイアログ */}
      {view.kind === 'submitError' && (
        <Dialog open>
          <DialogContent
            showCloseButton={false}
            onPointerDownOutside={(e) => e.preventDefault()}
            onEscapeKeyDown={(e) => e.preventDefault()}
          >
            <DialogHeader>
              <DialogTitle>
                {view.errorType === 'not_found'
                  ? t('quiz_submit_error_not_found_title')
                  : t('quiz_submit_error_dialog_title')}
              </DialogTitle>
              <DialogDescription>{view.message}</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              {view.errorType === 'network' && (
                <>
                  <Button variant="outline" onClick={view.onClose}>
                    {t('quiz_submit_error_dismiss_button')}
                  </Button>
                  <Button onClick={view.onRetry}>{t('quiz_submit_error_resend_button')}</Button>
                </>
              )}
              {view.errorType === 'not_found' && (
                <Button onClick={view.onNavigate}>
                  {t('quiz_submit_error_back_to_lectures_button')}
                </Button>
              )}
              {(view.errorType === 'validation' || view.errorType === 'disabled') && (
                <Button onClick={view.onClose}>
                  {t('quiz_submit_error_back_to_lecture_button')}
                </Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </ImmersiveLayout>
  )
}
