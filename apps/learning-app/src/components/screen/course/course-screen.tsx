import { ArrowUp, Ban, MessageCircle } from 'lucide-react'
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
import { LectureScheduleList } from '../_shared/lecture-schedule-list'
import type { LectureScheduleItem } from '../_shared/lecture-schedule-list'
import type { MaterialFileType } from '../_shared/material-card'
import { MaterialGrid, MaterialListCard } from '../_shared/material-list-card'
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

        {/* 資料カード（コンテキスト候補） */}
        {materials.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">
              {t('course_materials_heading')}
            </p>
            <MaterialGrid materialCardLayout={materialCardLayout}>
              {materials.map((material) => {
                const notice = material.isIndexingSkipped ? (
                  <>
                    <Ban className="size-3 shrink-0" aria-hidden="true" />
                    <span>{t('material_chat_unsupported_notice')}</span>
                  </>
                ) : undefined
                return material.documentType === 'link' && material.externalUrl != null ? (
                  // HTTP(S) リンク: 別タブで直接開く
                  <a
                    key={material.id}
                    href={material.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                    aria-label={material.title}
                    onClick={() => onLinkMaterialClick?.(material)}
                  >
                    <MaterialListCard
                      materialCardLayout={materialCardLayout}
                      title={material.title}
                      documentType={material.documentType}
                      fileType={material.fileType}
                      thumbnailUrl={material.thumbnailUrl}
                      description={material.description}
                      notice={notice}
                    />
                  </a>
                ) : material.documentType === 'link' ? (
                  // 非 HTTP(S) リンク: クリック不可カード
                  <div key={material.id} className="cursor-not-allowed">
                    <MaterialListCard
                      materialCardLayout={materialCardLayout}
                      title={material.title}
                      documentType={material.documentType}
                      fileType={material.fileType}
                      thumbnailUrl={material.thumbnailUrl}
                      description={t('common_unavailable')}
                      notice={notice}
                    />
                  </div>
                ) : (
                  // ファイル教材: 教材閲覧ページへの遷移を通知する
                  <MaterialListCard
                    materialCardLayout={materialCardLayout}
                    key={material.id}
                    title={material.title}
                    documentType={material.documentType}
                    fileType={material.fileType}
                    thumbnailUrl={material.thumbnailUrl}
                    description={material.description}
                    notice={notice}
                    onClick={onMaterialClick ? () => onMaterialClick(material) : undefined}
                    onThumbnailError={onThumbnailError}
                  />
                )
              })}
            </MaterialGrid>
          </div>
        )}

        {/* チャット履歴（必要時のみアクセス） */}
        {chats.length > 0 && (
          <div>
            <p className="mb-1 text-xs font-medium text-muted-foreground">
              {t('course_recent_chats_heading')}
            </p>
            <div className="divide-y divide-border">
              {chats.map((chat) => (
                <button
                  key={chat.id}
                  onClick={() => onChatClick?.(chat)}
                  className="flex w-full items-center gap-2.5 px-2 py-2.5 text-left text-sm text-foreground/80 transition-colors hover:text-foreground"
                >
                  <MessageCircle className="size-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{chat.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 下部スペーサー */}
      <div className="shrink-0 basis-8" />
    </div>
  )
}
