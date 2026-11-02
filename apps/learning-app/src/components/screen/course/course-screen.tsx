import { ArrowUp, Info } from 'lucide-react'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
  PromptInputContextPicker,
  PromptInputContextChips,
} from '@/components/ui/prompt-input'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { ChatSuggestions, ChatSuggestion } from '@/components/ui/chat-suggestion'
import { t } from '@/i18n/messages'
import { ChatHistoryList } from '../_shared/chat-history-list'
import { LectureScheduleList } from '../_shared/lecture-schedule-list'
import type { LectureScheduleItem } from '../_shared/lecture-schedule-list'
import type { MaterialFileType } from '../_shared/material-card'
import { MaterialGrid, MaterialListItem } from '../_shared/material-list-card'
import type { ChatHistoryItem } from '../_shared/types'

// --- 型定義 ---

export type { ChatHistoryItem }

export type CourseMaterialItem = {
  id: string
  title: string
  documentType: 'file' | 'link'
  fileType: MaterialFileType
  thumbnailUrl: string | null
  /** 補助テキスト（例: 'PDF · 3ページ', '外部リンク'） */
  description?: string
  /**
   * LinkDocument の外部 URL。HTTP(S) リンクのときに設定される。
   * 非 HTTP(S) の LinkDocument の場合は null（クリック不可として表示）。
   * FileDocument の場合も null。
   */
  externalUrl: string | null
  /**
   * インデックス処理が skipped かどうか。true の場合、受講生に
   * 「この資料に対する質問は現在サポートされていません」の補助テキストを表示する。
   */
  isIndexingSkipped: boolean
}

export type CourseLectureItem = LectureScheduleItem

export type CourseScreenProps = {
  /** コースタイトル */
  title: string
  /** 提供終了済み。案内を表示し、教材の空状態を終了向けの文言にする */
  closed?: boolean
  /** プロンプト入力のプレースホルダ */
  placeholder?: string
  /** 入力欄の上に表示するプロンプトサジェスト */
  promptSuggestions?: string[]
  /** 講義スケジュール一覧 */
  lectures?: CourseLectureItem[]
  /** 直近の未来講義の slug */
  nextLectureSlug?: string
  /** コースに直接紐づくチャット履歴（講義スコープのチャットは含まない） */
  chats?: ChatHistoryItem[]
  /** コースに直接紐づく資料 */
  materials?: CourseMaterialItem[]
  /** 追加済みコンテキスト */
  attachedContexts?: PromptInputContextItem[]
  /** 追加可能なコンテキスト */
  availableContexts?: PromptInputContextItem[]
  /** コンテキスト追加 */
  onAttachContext?: (item: PromptInputContextItem) => void
  /** コンテキスト削除 */
  onDetachContext?: (id: string) => void
  /** プロンプト送信時のコールバック */
  onSubmit?: (value: string) => void
  /** プロンプトサジェストクリック時のコールバック */
  onPromptSuggestionClick?: (text: string) => void
  /** チャット履歴クリック時のコールバック */
  onChatClick?: (chat: ChatHistoryItem) => void
  onRenameChat?: (chat: ChatHistoryItem, title: string) => void | Promise<void>
  /** 講義クリック時のコールバック */
  onLectureClick?: (lecture: CourseLectureItem) => void
  /** ファイル教材クリック時のコールバック */
  onMaterialClick?: (material: CourseMaterialItem) => void
  /** 外部リンク教材クリック時のコールバック（external_url が設定されている link 教材のみ） */
  onLinkMaterialClick?: (material: CourseMaterialItem) => void
  onThumbnailError?: () => void
  /** 教材一覧を新レイアウト（MaterialCard + 3 列）で表示するか。既定は旧レイアウト */
  materialCardLayout?: boolean
}

// --- メインコンポーネント ---

/**
 * コース画面 — コーススコープの会話空間。
 * Presentational component: props で受け取った状態を描画するだけ。
 */
export function CourseScreen({
  title,
  closed = false,
  placeholder = t('course_prompt_placeholder'),
  promptSuggestions = [],
  attachedContexts = [],
  availableContexts = [],
  lectures = [],
  nextLectureSlug,
  chats = [],
  materials = [],
  onAttachContext,
  onDetachContext,
  onSubmit,
  onPromptSuggestionClick,
  onChatClick,
  onRenameChat,
  onLectureClick,
  onMaterialClick,
  onLinkMaterialClick,
  onThumbnailError,
  materialCardLayout = false,
}: CourseScreenProps) {
  return (
    <div className="relative flex h-full flex-col overflow-y-auto px-6">
      {/* 上部スペーサー */}
      <div className="shrink-0 basis-[8vh] lg:basis-[20vh]" />

      {/* コンテンツ */}
      <div className="relative z-10 mx-auto w-full max-w-2xl space-y-8 sm:max-w-3xl">
        {/* タイトル */}
        <div className="space-y-1 text-center">
          <p className="text-xs font-medium text-muted-foreground">{t('course_label')}</p>
          <h1 className="text-2xl font-medium tracking-tight text-foreground">{title}</h1>
        </div>

        {/* 提供終了の案内 */}
        {closed && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
          >
            {/* 受講生の行動に関わる状態通知なので本文は補足色にせず、アイコンで通知だと示す（警告色は使わない） */}
            <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
            <p>{t('course_closed_notice')}</p>
          </div>
        )}

        {/* プロンプトサジェスト + 入力 */}
        <div className="space-y-4">
          {promptSuggestions.length > 0 && (
            <ChatSuggestions className="justify-center">
              {promptSuggestions.map((text) => (
                <ChatSuggestion key={text} onClick={() => onPromptSuggestionClick?.(text)}>
                  {text}
                </ChatSuggestion>
              ))}
            </ChatSuggestions>
          )}
          <PromptInput
            onSubmit={(e) => {
              e.preventDefault()
              const form = e.currentTarget
              const textarea = form.querySelector('textarea')
              if (textarea?.value && onSubmit) {
                onSubmit(textarea.value)
              }
            }}
          >
            <PromptInputContextChips items={attachedContexts} onRemove={onDetachContext} />
            <PromptInputTextarea placeholder={placeholder} />
            <PromptInputActions>
              <PromptInputContextPicker
                attached={attachedContexts}
                available={availableContexts}
                onAttach={onAttachContext}
                onDetach={onDetachContext}
              />
              <PromptInputSubmit>
                <ArrowUp className="size-4" />
                <span className="sr-only">{t('common_send')}</span>
              </PromptInputSubmit>
            </PromptInputActions>
          </PromptInput>
        </div>

        {/* 講義スケジュール */}
        {lectures.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {t('course_lecture_schedule_heading')}
            </p>
            <LectureScheduleList
              lectures={lectures}
              nextSlug={nextLectureSlug}
              onLectureClick={onLectureClick}
            />
          </div>
        )}

        {/* 資料カード（コンテキスト候補）。提供終了後はサーバーが空で返すため、空状態を示す */}
        {(materials.length > 0 || closed) && (
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {t('course_materials_heading')}
            </p>
            {materials.length === 0 && (
              <p className="text-sm text-muted-foreground">{t('course_materials_closed_empty')}</p>
            )}
            <MaterialGrid materialCardLayout={materialCardLayout}>
              {materials.map((material) => (
                <MaterialListItem
                  key={material.id}
                  material={material}
                  materialCardLayout={materialCardLayout}
                  onMaterialClick={onMaterialClick ? () => onMaterialClick(material) : undefined}
                  onLinkClick={() => onLinkMaterialClick?.(material)}
                  onThumbnailError={onThumbnailError}
                />
              ))}
            </MaterialGrid>
          </div>
        )}

        {/* チャット履歴（必要時のみアクセス） */}
        <ChatHistoryList
          heading={t('course_recent_chats_heading')}
          chats={chats}
          onChatClick={onChatClick}
          onRenameChat={onRenameChat}
        />
      </div>

      {/* 下部スペーサー */}
      <div className="shrink-0 basis-8" />
    </div>
  )
}
