import { useState, useRef, useEffect, type ReactNode } from 'react'
import { ArrowUp, Download, History, MessageCircle, PanelRightClose, Plus } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import {
  ChatPanel,
  ChatPanelHeader,
  ChatPanelMessages,
  ChatPanelFooter,
  ChatPanelErrorBanner,
} from '@/components/ui/chat'
import { ChatMessage, ChatMessageLoading } from '@/components/ui/chat-message'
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
import { ChatMarkdown } from '@/components/ui/chat-markdown'
import { ScrollToBottomButton } from '@/components/ui/scroll-to-bottom-button'
import { t } from '@/i18n/messages'
import type { ChatHistoryItem } from '../_shared/types'

// --- 型定義 ---

export type ChatMessageItem = {
  id: string
  role: 'user' | 'assistant'
  content: string
}

export type MaterialScreenProps = {
  /** メインコンテンツ領域（PDF ビューア等） */
  children: ReactNode
  /** 閉じるボタン押下時のコールバック */
  onClose: () => void

  // --- ページ表示（read-only。縦スクロール化に伴いページ送りは廃止） ---
  /** 現在のページ番号（1始まり） */
  currentPage?: number
  /** 総ページ数 */
  totalPages?: number
  /** ダウンロードボタン押下時のコールバック */
  onDownload?: () => void
  /** ヘッダーの追加アクション */
  headerActions?: ReactNode
  /** ピルの外に独立して置くヘッダーアクション（ラベル付きボタン等） */
  headerStandaloneActions?: ReactNode

  // --- チャットパネル ---
  /** パネルの開閉状態 */
  chatPanelOpen?: boolean
  /** パネル開閉トグル */
  onToggleChatPanel?: () => void
  /** メッセージ一覧 */
  messages?: ChatMessageItem[]
  /** ストリーミング中かどうか */
  isLoading?: boolean
  /** エラーメッセージ */
  error?: string | null
  /** 入力値 */
  inputValue?: string
  /** 入力値変更コールバック */
  onInputChange?: (value: string) => void
  /** 送信コールバック */
  onSubmit?: (value: string) => void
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
  /** 新規チャット作成 */
  onNewChat?: () => void
  /** 最近のチャット一覧（空状態エリア用、直近数件） */
  chats?: ChatHistoryItem[]
  /** DropdownMenu用チャット一覧（全件） */
  allChats?: ChatHistoryItem[]
  /** チャット項目クリック */
  onChatClick?: (chat: ChatHistoryItem) => void
}

// --- チャットパネル ---

export function MaterialChatPanel({
  messages = [],
  isLoading = false,
  error,
  inputValue = '',
  onInputChange,
  onSubmit,
  attachedContexts = [],
  availableContexts = [],
  onAttachContext,
  onDetachContext,
  suggestions = [],
  placeholder = t('material_chat_placeholder'),
  onNewChat,
  onClose,
  chats = [],
  allChats = [],
  onChatClick,
}: {
  messages?: ChatMessageItem[]
  isLoading?: boolean
  error?: string | null
  inputValue?: string
  onInputChange?: (value: string) => void
  onSubmit?: (value: string) => void
  attachedContexts?: PromptInputContextItem[]
  availableContexts?: PromptInputContextItem[]
  onAttachContext?: (item: PromptInputContextItem) => void
  onDetachContext?: (id: string) => void
  suggestions?: string[]
  placeholder?: string
  onNewChat?: () => void
  onClose?: () => void
  chats?: ChatHistoryItem[]
  allChats?: ChatHistoryItem[]
  onChatClick?: (chat: ChatHistoryItem) => void
}) {
  const hasMessages = messages.length > 0
  const containerRef = useRef<HTMLDivElement>(null)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = inputValue.trim()
    if (trimmed && onSubmit) onSubmit(trimmed)
  }

  return (
    // 教材と並ぶ狭幅サイドバー（lg+）で本文を UIテキスト相当（14px / 行送り 1.5）に詰め、1画面の情報量を確保する。
    // <lg ではパネルがオーバーレイ（画面の大半）でチャット自体が主読み面になるため基準サイズのまま。
    // 境界は px（1024px）で書く——構造側の切替（useMediaQuery の DESKTOP_QUERY / layoutStore は
    // matchMedia('(min-width: 1024px)') = px 基準）と厳密に一致させるため（lg: の 64rem では既定 16px 以外でズレる）。
    // assistant の .chat-markdown と user の text-base は同一の吹き出し（data-slot=chat-message-bubble）に載るため
    // 1セレクタで一括上書きする。h2 / h3 / code / table は rem 指定のため基準サイズのまま変わらない。
    <ChatPanel className="[@media(width>=1024px)]:[&_[data-slot=chat-message-bubble]]:text-sm [@media(width>=1024px)]:[&_[data-slot=chat-message-bubble]]:leading-normal">
      <ChatPanelHeader>
        {(allChats.length > 0 || onNewChat) && (
          <span className="inline-flex items-center rounded-full border border-border glass px-1">
            {allChats.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
                  aria-label={t('material_chat_history')}
                >
                  <History className="size-4" />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-64 max-h-80 overflow-y-auto">
                  {allChats.map((chat) => (
                    <DropdownMenuItem key={chat.id} onClick={() => onChatClick?.(chat)}>
                      <MessageCircle className="size-3.5 shrink-0 text-muted-foreground" />
                      <span className="truncate">{chat.title}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
            {onNewChat && (
              <button
                onClick={onNewChat}
                className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
                aria-label={t('material_chat_new')}
              >
                <Plus className="size-4" />
              </button>
            )}
          </span>
        )}
        {onClose && (
          <button
            onClick={onClose}
            className="inline-flex rounded-full border border-border glass p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
            aria-label={t('material_chat_close')}
          >
            <PanelRightClose className="size-4" />
          </button>
        )}
      </ChatPanelHeader>

      <ChatPanelMessages ref={containerRef}>
        {!hasMessages && !isLoading ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-8">
            <div className="flex flex-col items-center gap-4">
              <p className="text-sm text-muted-foreground">{t('material_chat_empty')}</p>
              {suggestions.length > 0 && (
                <ChatSuggestions>
                  {suggestions.map((text) => (
                    <ChatSuggestion key={text} onClick={() => onSubmit?.(text)}>
                      {text}
                    </ChatSuggestion>
                  ))}
                </ChatSuggestions>
              )}
            </div>
            {chats.length > 0 && (
              <div className="w-full px-2">
                <p className="mb-1 text-xs font-medium text-muted-foreground">
                  {t('material_chat_recent_heading')}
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
        ) : (
          <div className="space-y-4">
            {messages.map((msg) => (
              <ChatMessage key={msg.id} role={msg.role}>
                {msg.role === 'assistant' ? (
                  <ChatMarkdown>{msg.content}</ChatMarkdown>
                ) : (
                  msg.content
                )}
              </ChatMessage>
            ))}
            {/* 最初のトークン（アシスタントメッセージ開始）が届くまでのみ表示する。
                届いた後はアシスタントの吹き出し自体がストリーミング表示を担うため、
                ここで出し続けると二重表示になる。 */}
            {isLoading && messages[messages.length - 1]?.role !== 'assistant' && (
              <ChatMessageLoading />
            )}
            <ScrollToBottomButton scrollContainerRef={containerRef} />
          </div>
        )}
      </ChatPanelMessages>

      {error && <ChatPanelErrorBanner>{error}</ChatPanelErrorBanner>}

      <ChatPanelFooter>
        <PromptInput onSubmit={handleSubmit} disabled={isLoading}>
          <PromptInputContextChips items={attachedContexts} onRemove={onDetachContext} />
          <PromptInputTextarea
            placeholder={placeholder}
            value={inputValue}
            onChange={(e) => onInputChange?.(e.target.value)}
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
      </ChatPanelFooter>
    </ChatPanel>
  )
}

// --- メインコンポーネント ---

/**
 * 教材閲覧画面 — ImmersiveLayout ベースの没入型ビューア + チャットパネル。
 * Presentational component: props で受け取った状態を描画するだけ。
 */
export function MaterialScreen({
  children,
  onClose,
  currentPage,
  totalPages,
  onDownload,
  headerActions,
  headerStandaloneActions,
  chatPanelOpen = false,
  onToggleChatPanel,
  messages,
  isLoading,
  error,
  inputValue,
  onInputChange,
  onSubmit,
  attachedContexts,
  availableContexts,
  onAttachContext,
  onDetachContext,
  suggestions,
  placeholder,
  onNewChat,
  chats,
  allChats,
  onChatClick,
}: MaterialScreenProps) {
  const [panelOpen, setPanelOpen] = useState(chatPanelOpen)

  useEffect(() => {
    setPanelOpen(chatPanelOpen)
  }, [chatPanelOpen])

  const handleTogglePanel = () => {
    if (onToggleChatPanel) {
      onToggleChatPanel()
    } else {
      setPanelOpen((prev) => !prev)
    }
  }

  const pageActions =
    headerActions ??
    (currentPage != null && totalPages != null ? (
      <>
        <span className="text-xs tabular-nums text-secondary-foreground">
          {currentPage} / {totalPages}
        </span>
        {onDownload && (
          <button
            onClick={onDownload}
            className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
            aria-label={t('material_download_aria')}
          >
            <Download className="size-4" />
          </button>
        )}
      </>
    ) : undefined)

  const chatPanel = (
    <MaterialChatPanel
      messages={messages}
      isLoading={isLoading}
      error={error}
      inputValue={inputValue}
      onInputChange={onInputChange}
      onSubmit={onSubmit}
      attachedContexts={attachedContexts}
      availableContexts={availableContexts}
      onAttachContext={onAttachContext}
      onDetachContext={onDetachContext}
      suggestions={suggestions}
      placeholder={placeholder}
      onNewChat={onNewChat}
      onClose={handleTogglePanel}
      chats={chats}
      allChats={allChats}
      onChatClick={onChatClick}
    />
  )

  return (
    <ImmersiveLayout
      onClose={onClose}
      headerActions={pageActions}
      headerStandaloneActions={headerStandaloneActions}
      sidePanel={chatPanel}
      sidePanelOpen={onToggleChatPanel ? chatPanelOpen : panelOpen}
      onToggleSidePanel={handleTogglePanel}
    >
      {children}
    </ImmersiveLayout>
  )
}
