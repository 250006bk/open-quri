import { Info } from 'lucide-react'

import { Button } from '@quri/ui/button'
import { useTranslation } from '@/i18n/messages'
import { getContentLocaleAttributes } from '@/lib/content-locale'

interface QuizStartScreenProps {
  questionCount: number
  lectureTitle: string
  lectureTitleLocale?: string
  onStart: () => void
  onBack: () => void
}

export default function QuizStartScreen({
  questionCount,
  lectureTitle,
  lectureTitleLocale,
  onStart,
  onBack,
}: QuizStartScreenProps) {
  const t = useTranslation()
  return (
    <div className="flex h-full items-center justify-center p-4">
      <div className="flex w-full max-w-md flex-col gap-4 rounded-xl border bg-card p-8 shadow-sm">
        {/* 見出し */}
        <div className="text-center">
          <h1 className="text-2xl font-bold">{t('quiz_start_heading')}</h1>
          <p
            {...getContentLocaleAttributes(lectureTitleLocale)}
            className="mt-1 text-sm text-muted-foreground"
          >
            {lectureTitle}
          </p>
        </div>

        {/* callout */}
        <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm">
          <Info className="size-4 shrink-0" aria-hidden="true" />
          {t('quiz_start_callout')}
        </div>

        {/* 説明文 */}
        <div className="space-y-3">
          <p className="text-sm">{t('quiz_start_description')}</p>
          <ul className="list-inside list-disc space-y-1.5 text-sm">
            <li>{t('quiz_start_total_questions', { count: questionCount })}</li>
            <li>{t('quiz_start_records_on_answer')}</li>
            <li>{t('quiz_start_no_back')}</li>
            <li>{t('quiz_start_skippable')}</li>
          </ul>
        </div>

        {/* ボタン */}
        <div className="flex gap-3">
          <Button variant="outline" className="flex-1" onClick={onBack}>
            {t('quiz_start_back_button')}
          </Button>
          <Button className="flex-1" onClick={onStart}>
            {t('quiz_start_begin_button')}
          </Button>
        </div>
      </div>
    </div>
  )
}
