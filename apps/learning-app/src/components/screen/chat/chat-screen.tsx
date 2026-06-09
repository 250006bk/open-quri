import { useState, useRef, useCallback, type ReactNode } from 'react'
import { ArrowUp, Check, ChevronRight, Copy, MapPin, ThumbsDown, ThumbsUp } from 'lucide-react'
import { ChatMarkdown } from '@/components/ui/chat-markdown'
import { ChatMessage, ChatMessageLoading } from '@/components/ui/chat-message'
import { ChatMessageActions, ChatMessageAction } from '@/components/ui/chat-message-actions'
import { CitationSources, type CitationSourceItem } from '@/components/ui/citation-sources'
import {
  StreamingStatus,
  ThoughtStepCollapsible,
  ToolStepCollapsible,
  type StreamingState,
  type TraceStepItem,
} from '@/features/chat'
import { ChatSuggestions, ChatSuggestion } from '@/components/ui/chat-suggestion'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
  PromptInputContextPicker,
  PromptInputContextChips,
} from '@/components/ui/prompt-input'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { t } from '@/i18n/messages'
import { ScrollToBottomButton } from '@/components/ui/scroll-to-bottom-button'

// --- 型定義 ---

export type ChatMessageItem = {
  id: string
  role: 'user' | 'assistant'
  content: string
  citations?: CitationSourceItem[]
  /** 当該ユーザーが付けたフィードバック。null/未定義は未選択。 */
  feedback?: 'good' | 'bad' | null
  traceSteps?: TraceStepItem[]
}

export type ScopeLecture = {
  slug: string
  title: string
}

export type ScopeCourse = {
  slug: string
  title: string
  lectures?: ScopeLecture[]
}

export type ChatScreenProps = {
  /** メッセージ一覧 */
  messages: ChatMessageItem[]
  /** 引用元カードクリック時のコールバック */
  onCitationClick?: (source: CitationSourceItem) => void
  /** ストリーミング中かどうか */
  isLoading?: boolean
  /** エラーメッセージ */
  error?: string | null
  /** 入力値 */
  inputValue: string
  /** 入力値変更コールバック */
  onInputChange: (value: string) => void
  /** 送信コールバック */
  onSubmit: (value: string) => void
  /** チャットが属するスコープの表示名（例: コース名、講義名） */
  scopeLabel?: string
  /** スコープ選択用コースツリー */
  courses?: ScopeCourse[]
  /** 現在選択中のコーススラッグ */
  activeCourseSlug?: string
  /** 現在選択中の講義スラッグ */
  activeLectureSlug?: string
  /** 「すべてのコースを対象に質問」クリック時のコールバック */
  onAllCoursesClick?: () => void
  /** コースクリック時のコールバック */
  onCourseClick?: (slug: string) => void
  /** 講義クリック時のコールバック */
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
  /** 追加済みコンテキスト */
  attachedContexts?: PromptInputContextItem[]
  /** 追加可能なコンテキスト */
  availableContexts?: PromptInputContextItem[]
  /** コンテキスト追加 */
  onAttachContext?: (item: PromptInputContextItem) => void
  /** コンテキスト削除 */
  onDetachContext?: (id: string) => void
  /** 空状態のサジェスト一覧 */
  suggestions?: string[]
  /** 入力欄プレースホルダ */
  placeholder?: string
  /** 入力欄の上に表示する追加コンテンツ（コンテキスト表示等） */
  inputPrefix?: ReactNode
  /**
   * フィードバック変更時のコールバック。next=null は解除。
   * 同じボタン再押下で解除、逆側押下で上書きする UX をコールサイトで組み立てる前提。
   */
  onFeedback?: (messageId: string, next: 'good' | 'bad' | null) => void
  /** フィードバック保存中のメッセージ ID 集合。該当メッセージの Good/Bad ボタンは disabled になる。 */
  pendingFeedbackMessageIds?: ReadonlySet<string>
  /** ストリーミング中の処理ステータス */
  streamingStatus?: StreamingState | null
}

// --- スコープPopover ---

function ScopePopover({
  label,
  courses,
  activeCourseSlug,
  activeLectureSlug,
  onAllCoursesClick,
  onCourseClick,
  onLectureClick,
}: {
  label?: string
  courses: ScopeCourse[]
  activeCourseSlug?: string
  activeLectureSlug?: string
  onAllCoursesClick?: () => void
  onCourseClick?: (slug: string) => void
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
}) {
  const [open, setOpen] = useState(false)
  const isAllSelected = !activeCourseSlug

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button className="inline-flex items-center gap-1.5 rounded-full border border-border glass p-2 text-xs text-secondary-foreground transition-colors hover:text-foreground tap-target-y">
          <MapPin className="size-4" />
          {label && <span>{label}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2 text-xs">
        <div className="flex flex-col gap-0.5">
          <button
            onClick={() => {
              onAllCoursesClick?.()
              setOpen(false)
            }}
            className={cn(
              'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted',
              isAllSelected ? 'font-medium text-foreground' : 'text-secondary-foreground'
            )}
          >
            <span>{t('chat_scope_all_courses')}</span>
            {isAllSelected && <Check className="ml-auto size-3.5 shrink-0 text-foreground" />}
          </button>
          {courses.map((course) => (
            <ScopeTreeItem
              key={course.slug}
              course={course}
              activeCourseSlug={activeCourseSlug}
              activeLectureSlug={activeLectureSlug}
              onCourseClick={(slug) => {
                onCourseClick?.(slug)
                setOpen(false)
              }}
              onLectureClick={(cs, ls) => {
                onLectureClick?.(cs, ls)
                setOpen(false)
              }}
            />
          ))}
        </div>
      </PopoverContent>
    </Popover>
  )
}

function ScopeTreeItem({
  course,
  activeCourseSlug,
  activeLectureSlug,
  onCourseClick,
  onLectureClick,
}: {
  course: ScopeCourse
  activeCourseSlug?: string
  activeLectureSlug?: string
  onCourseClick?: (slug: string) => void
  onLectureClick?: (courseSlug: string, lectureSlug: string) => void
}) {
  const isActiveCourse = course.slug === activeCourseSlug
  const isCourseSelected = isActiveCourse && !activeLectureSlug
  const [expanded, setExpanded] = useState(isActiveCourse)
  const hasLectures = course.lectures && course.lectures.length > 0

  return (
    <div>
      <div className="flex items-center">
        {hasLectures ? (
          <button
            onClick={() => setExpanded(!expanded)}
            className="shrink-0 rounded-md p-1 text-muted-foreground transition-colors hover:text-foreground"
          >
            <ChevronRight className={cn('size-3 transition-transform', expanded && 'rotate-90')} />
          </button>
        ) : null}
        <button
          onClick={() => onCourseClick?.(course.slug)}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-1.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted',
            isCourseSelected ? 'font-medium text-foreground' : 'text-secondary-foreground'
          )}
        >
          <span className="truncate">{course.title}</span>
          {isCourseSelected && <Check className="ml-auto size-3.5 shrink-0 text-foreground" />}
        </button>
      </div>
      {expanded && hasLectures && (
        <div className="ml-[9px] flex flex-col gap-0.5 border-l border-border pl-[15px]">
          {course.lectures!.map((lecture) => {
            const isActive = isActiveCourse && lecture.slug === activeLectureSlug
            return (
              <button
                key={lecture.slug}
                onClick={() => onLectureClick?.(course.slug, lecture.slug)}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-muted',
                  isActive ? 'font-medium text-foreground' : 'text-secondary-foreground'
                )}
              >
                <span className="truncate">{lecture.title}</span>
                {isActive && <Check className="ml-auto size-3.5 shrink-0 text-foreground" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// --- メッセージアクション ---

/** アシスタントメッセージ本文を 2 秒間クリップボードにコピー。内部状態（copied）で完結する。 */
function CopyButton({ content }: { content: string }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = useCallback(async () => {
    await navigator.clipboard.writeText(content)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }, [content])

  return (
    <ChatMessageAction label={t('chat_copy')} onClick={handleCopy}>
      {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
    </ChatMessageAction>
  )
}

/** Good/Bad トグル。完全に props 駆動で状態を持たない presentational。 */
function FeedbackButtons({
  messageId,
  feedback,
  onFeedback,
  disabled,
}: {
  messageId: string
  feedback: 'good' | 'bad' | null
  onFeedback: (messageId: string, next: 'good' | 'bad' | null) => void
  disabled: boolean
}) {
  const isGoodSelected = feedback === 'good'
  const isBadSelected = feedback === 'bad'

  const handleClick = (next: 'good' | 'bad') => () => {
    // 同じボタン再押下で解除、逆側押下で上書き
    onFeedback(messageId, feedback === next ? null : next)
  }

  return (
    <>
      <ChatMessageAction
        label={t('chat_feedback_good')}
        active={isGoodSelected}
        aria-pressed={isGoodSelected}
        disabled={disabled}
        onClick={handleClick('good')}
      >
        <ThumbsUp className="size-3.5" fill={isGoodSelected ? 'currentColor' : 'none'} />
      </ChatMessageAction>
      <ChatMessageAction
        label={t('chat_feedback_bad')}
        active={isBadSelected}
        aria-pressed={isBadSelected}
        disabled={disabled}
        onClick={handleClick('bad')}
      >
        <ThumbsDown className="size-3.5" fill={isBadSelected ? 'currentColor' : 'none'} />
      </ChatMessageAction>
    </>
  )
}

// --- メインコンポーネント ---

/**
 * チャット画面 — メインコンテンツ領域でのフルスクリーンチャット。
 * Presentational component: props で受け取った状態を描画するだけ。
 */
export function ChatScreen({
  messages,
  onCitationClick,
  isLoading = false,
  error,
  inputValue,
  onInputChange,
  onSubmit,
  scopeLabel,
  courses = [],
  activeCourseSlug,
  activeLectureSlug,
  onAllCoursesClick,
  onCourseClick,
  onLectureClick,
  attachedContexts = [],
  availableContexts = [],
  onAttachContext,
  onDetachContext,
  suggestions = [],
  placeholder = t('chat_input_placeholder'),
  inputPrefix,
  onFeedback,
  pendingFeedbackMessageIds,
  streamingStatus,
}: ChatScreenProps) {
  const hasMessages = messages.length > 0
  const containerRef = useRef<HTMLDivElement>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = inputValue.trim()
    if (trimmed) onSubmit(trimmed)
  }

  return (
    <div className="relative flex h-full flex-col bg-background">
      {/* スコープ表示（フロート） */}
      {courses.length > 0 && (
        <div className="absolute right-4 top-3 z-10">
          <ScopePopover
            label={scopeLabel}
            courses={courses}
            activeCourseSlug={activeCourseSlug}
            activeLectureSlug={activeLectureSlug}
            onAllCoursesClick={onAllCoursesClick}
            onCourseClick={onCourseClick}
            onLectureClick={onLectureClick}
          />
        </div>
      )}

      {/* メッセージ領域 */}
      <div ref={containerRef} className="flex-1 overflow-y-auto">
        {!hasMessages && !isLoading ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-4">
            <p className="text-sm text-muted-foreground">{t('chat_empty_prompt')}</p>
            {suggestions.length > 0 && (
              <ChatSuggestions>
                {suggestions.map((text) => (
                  <ChatSuggestion key={text} onClick={() => onSubmit(text)}>
                    {text}
                  </ChatSuggestion>
                ))}
              </ChatSuggestions>
            )}
          </div>
        ) : (
          <div className={cn('px-4', courses.length > 0 ? 'pt-14' : 'pt-6')}>
            <div className="mx-auto max-w-2xl">
              <div className="space-y-4 pb-6">
                {messages.map((msg, idx) => {
                  const isLastMessage = idx === messages.length - 1
                  const isStreaming = isLoading && isLastMessage
                  // text-start 後の in-flight assistant メッセージには、ストリーミング中の
                  // ツールステップを本文の前にインライン配置して、復元時と同じ順序にそろえる。
                  const liveToolSteps =
                    isStreaming && msg.role === 'assistant'
                      ? (streamingStatus?.toolSteps ?? [])
                      : []
                  const hasRestoredSteps = (msg.traceSteps?.length ?? 0) > 0
                  return (
                    <ChatMessage key={msg.id} role={msg.role}>
                      {msg.role === 'assistant' ? (
                        <>
                          {/* 復元されたトレースステップ（スレッド再開時）またはストリーミング中のツールステップ */}
                          {(hasRestoredSteps || liveToolSteps.length > 0) && (
                            <div className="mb-2 flex flex-col gap-2">
                              {msg.traceSteps?.map((step, i) =>
                                step.type === 'thought' ? (
                                  <ThoughtStepCollapsible
                                    key={`thought-${i}`}
                                    content={step.content}
                                  />
                                ) : (
                                  <ToolStepCollapsible key={step.toolCallId} step={step} />
                                )
                              )}
                              {liveToolSteps.map((step) => (
                                <ToolStepCollapsible key={step.toolCallId} step={step} />
                              ))}
                            </div>
                          )}
                          <ChatMarkdown>{msg.content}</ChatMarkdown>
                          {msg.citations && msg.citations.length > 0 && (
                            <CitationSources
                              sources={msg.citations}
                              onSourceClick={onCitationClick}
                            />
                          )}
                          {!isStreaming && (
                            <ChatMessageActions>
                              {onFeedback && (
                                <FeedbackButtons
                                  messageId={msg.id}
                                  feedback={msg.feedback ?? null}
                                  onFeedback={onFeedback}
                                  disabled={pendingFeedbackMessageIds?.has(msg.id) ?? false}
                                />
                              )}
                              <CopyButton content={msg.content} />
                            </ChatMessageActions>
                          )}
                        </>
                      ) : (
                        msg.content
                      )}
                    </ChatMessage>
                  )
                })}
                {/* text-start 前（assistant メッセージ未開始）のみ後置: ユーザーメッセージの直後に並ぶ */}
                {isLoading &&
                  messages[messages.length - 1]?.role !== 'assistant' &&
                  streamingStatus?.toolSteps &&
                  streamingStatus.toolSteps.length > 0 && (
                    <div className="flex flex-col gap-2">
                      {streamingStatus.toolSteps.map((step) => (
                        <ToolStepCollapsible key={step.toolCallId} step={step} />
                      ))}
                    </div>
                  )}
                {/* ストリーミング中のステータス表示（ツールステップの後に表示） */}
                {isLoading &&
                  (streamingStatus ? (
                    <StreamingStatus phase={streamingStatus.phase} />
                  ) : (
                    <ChatMessageLoading />
                  ))}
              </div>
              <ScrollToBottomButton scrollContainerRef={containerRef} />
            </div>
          </div>
        )}
      </div>

      {/* エラーバナー */}
      {error && (
        <div className="border-t border-destructive/20 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
          {error}
        </div>
      )}

      {/* 入力領域（pb は基準 1rem を保ちつつ、ホームインジケータ分まで拡張） */}
      <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-2xl">
          {inputPrefix}
          <PromptInput onSubmit={handleSubmit} disabled={isLoading}>
            <PromptInputContextChips items={attachedContexts} onRemove={onDetachContext} />
            <PromptInputTextarea
              placeholder={placeholder}
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
            />
            <PromptInputActions className="justify-between">
              <PromptInputContextPicker
                attached={attachedContexts}
                available={availableContexts}
                onAttach={onAttachContext}
                onDetach={onDetachContext}
              />
              <PromptInputSubmit>
                <ArrowUp className="size-4" />
              </PromptInputSubmit>
            </PromptInputActions>
          </PromptInput>
        </div>
      </div>
    </div>
  )
}
