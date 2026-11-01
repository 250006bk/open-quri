import { useTranslation } from '@/i18n/messages'

interface QuizInsufficientQuestionsScreenProps {
  onBack: () => void
}

/** 422: 出題に必要な問題数が不足しているときのエラー画面 */
export function QuizInsufficientQuestionsScreen({ onBack }: QuizInsufficientQuestionsScreenProps) {
  const t = useTranslation()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-xl font-semibold">{t('quiz_error_insufficient_title')}</p>
        <p className="text-sm text-muted-foreground">{t('quiz_error_insufficient_description')}</p>
        <button
          onClick={onBack}
          className="text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('quiz_error_back_to_lecture')}
        </button>
      </div>
    </div>
  )
}

interface QuizNotFoundScreenProps {
  onBack: () => void
}

/** 404: 講義が存在しないときのエラー画面 */
export function QuizNotFoundScreen({ onBack }: QuizNotFoundScreenProps) {
  const t = useTranslation()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-xl font-semibold">{t('quiz_error_lecture_not_found_title')}</p>
        <p className="text-sm text-muted-foreground">
          {t('quiz_error_lecture_not_found_description')}
        </p>
        <button
          onClick={onBack}
          className="text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('quiz_error_back_to_lectures')}
        </button>
      </div>
    </div>
  )
}

interface QuizSessionNotFoundScreenProps {
  onBack: () => void
}

/** 404: セッション結果が見つからないときのエラー画面 */
export function QuizSessionNotFoundScreen({ onBack }: QuizSessionNotFoundScreenProps) {
  const t = useTranslation()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-xl font-semibold">{t('quiz_error_session_not_found_title')}</p>
        <p className="text-sm text-muted-foreground">
          {t('quiz_error_session_not_found_description')}
        </p>
        <button
          onClick={onBack}
          className="text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('quiz_error_back_to_lecture')}
        </button>
      </div>
    </div>
  )
}

interface QuizSessionAccessDeniedScreenProps {
  onBack: () => void
}

/** 403: 他の受講生のセッションにアクセスしようとしたときのエラー画面 */
export function QuizSessionAccessDeniedScreen({ onBack }: QuizSessionAccessDeniedScreenProps) {
  const t = useTranslation()
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
      <div className="flex w-full max-w-sm flex-col items-center gap-3 rounded-xl bg-card p-6 text-center">
        <p className="text-xl font-semibold">{t('quiz_error_session_access_denied_title')}</p>
        <p className="text-sm text-muted-foreground">
          {t('quiz_error_session_access_denied_description')}
        </p>
        <button
          onClick={onBack}
          className="text-sm text-primary underline-offset-4 hover:underline"
        >
          {t('quiz_error_back_to_lecture')}
        </button>
      </div>
    </div>
  )
}
