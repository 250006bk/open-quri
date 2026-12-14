import type { RefObject } from 'react'
import { GraduationCap, X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { ChatMarkdown } from '@/components/ui/chat-markdown'
import { OverlayPanel } from '@/components/ui/overlay-panel'
import { getContentLocaleAttributes } from '@/lib/content-locale'
import { useIsDesktop } from '@/lib/useMediaQuery'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'

export type InstructorQuestionDetailItem = {
  id: string
  /** open=回答待ち / answered=回答済み。 */
  status: 'open' | 'answered'
  /** 送信先スコープの表示名。 */
  scopeLabel?: string
  /** 送信先スコープ名の翻訳 locale。省略時は本文方向を自動判定する。 */
  scopeLabelLocale?: string
  /** 講師に送った質問文。 */
  question: string
  /** 講師からの回答（未回答なら undefined）。 */
  answer?: string
}

export type InstructorQuestionDetailPanelProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** 表示する講師への質問の詳細（null なら何も表示しない）。 */
  detail: InstructorQuestionDetailItem | null
  /** 画面幅に関わらず overlay で開く。`useIsDesktop()` はウィンドウ幅で判定するため、教材サイドバーのような狭い容器では true を渡す。 */
  forceOverlay?: boolean
  /** overlay を閉じた後にフォーカスを戻す操作元。 */
  restoreFocusRef?: RefObject<HTMLElement | null>
}

/** ヘッダ + 本文。インライン側パネル / overlay の両方で同じ中身を描画する。 */
function PanelBody({
  detail,
  onOpenChange,
}: Pick<InstructorQuestionDetailPanelProps, 'detail' | 'onOpenChange'>) {
  const t = useTranslation()
  const answered = detail?.status === 'answered'
  return (
    <>
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <p className="flex items-center gap-1.5 text-sm font-medium text-foreground">
          <GraduationCap className="size-4 shrink-0" aria-hidden="true" />
          {t('chat_instructor_question_header')}
        </p>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t('close_button')}
          onClick={() => onOpenChange(false)}
        >
          <X className="size-4" aria-hidden="true" />
        </Button>
      </div>

      {detail && (
        <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
          <div className="flex flex-col gap-1.5">
            <span
              className={cn(
                'inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium',
                answered ? 'bg-primary/10 text-primary' : 'bg-secondary text-secondary-foreground'
              )}
            >
              {answered
                ? t('chat_instructor_question_panel_answered')
                : t('chat_instructor_question_panel_waiting')}
            </span>
            {detail.scopeLabel && (
              <p className="text-xs text-secondary-foreground">
                {t('chat_instructor_question_scope_prefix')}
                <span
                  className="text-foreground"
                  {...getContentLocaleAttributes(detail.scopeLabelLocale)}
                >
                  {detail.scopeLabel}
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-secondary-foreground">
              {t('chat_instructor_question_header')}
            </p>
            <div
              dir="auto"
              lang=""
              className="rounded-xl bg-secondary px-4 py-3 text-sm break-words text-foreground"
            >
              {detail.question}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-xs font-medium text-secondary-foreground">
              {t('chat_instructor_question_answer_header')}
            </p>
            {detail.answer ? (
              <div
                dir="auto"
                lang=""
                className="chat-markdown rounded-xl border border-border bg-secondary/40 px-4 py-3 text-sm"
              >
                <ChatMarkdown dataImagesOnly>{detail.answer}</ChatMarkdown>
              </div>
            ) : (
              <p className="rounded-xl border border-dashed border-border px-4 py-3 text-sm text-muted-foreground">
                {t('chat_instructor_question_panel_waiting')}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  )
}

/** lg+ は AI 対話を見ながら読めるようスレッドの右に並べ、<lg は overlay として重ねる。 */
export function InstructorQuestionDetailPanel({
  open,
  onOpenChange,
  detail,
  forceOverlay = false,
  restoreFocusRef,
}: InstructorQuestionDetailPanelProps) {
  const t = useTranslation()
  const isDesktop = useIsDesktop()

  if (isDesktop && !forceOverlay) {
    // 閉じているときは描画しない＝幅を占有せず、スレッドが全幅に戻る。
    if (!open) return null
    return (
      <aside
        aria-label={t('chat_instructor_question_header')}
        className="flex h-full w-96 shrink-0 flex-col border-s border-border bg-background"
      >
        <PanelBody detail={detail} onOpenChange={onOpenChange} />
      </aside>
    )
  }

  return (
    <OverlayPanel
      open={open}
      onOpenChange={onOpenChange}
      side="end"
      ariaLabel={t('chat_instructor_question_header')}
      className="w-96"
      restoreFocusRef={restoreFocusRef}
    >
      <PanelBody detail={detail} onOpenChange={onOpenChange} />
    </OverlayPanel>
  )
}
