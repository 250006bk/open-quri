import { useState, useEffect, useRef, type ReactNode } from 'react'
import { Download, History, PanelRightClose, Plus } from 'lucide-react'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import { ChatPanel, ChatPanelHeader } from '@/components/ui/chat'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ChatConversation, type ChatConversationProps } from '@/features/chat'
import { useTranslation } from '@/i18n/messages'
import { ChatHistoryList } from '../_shared/chat-history-list'
import type { ChatHistoryItem } from '../_shared/types'

// --- 型定義 ---

export type MaterialChatProps = Partial<
  Pick<
    ChatConversationProps,
    | 'messages'
    | 'isLoading'
    | 'error'
    | 'operationError'
    | 'inputValue'
    | 'onInputChange'
    | 'onSubmit'
    | 'suggestions'
    | 'placeholder'
    | 'onCitationClick'
    | 'onFeedback'
    | 'pendingFeedbackMessageIds'
    | 'streamingStatus'
    | 'instructorQuestion'
    | 'instructorQuestionDetail'
  >
>

export type MaterialScreenProps = MaterialChatProps & {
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

  // --- チャットパネル（メッセージ・入力欄まわりの prop は MaterialChatProps に含まれる） ---
  /** パネルの開閉状態 */
  chatPanelOpen?: boolean
  /** パネル開閉トグル */
  onToggleChatPanel?: () => void
  /** 新規チャット作成 */
  onNewChat?: () => void
  /** 最近のチャット一覧（空状態エリア用、直近数件） */
  chats?: ChatHistoryItem[]
  allChats?: ChatHistoryItem[]
  /** チャット項目クリック */
  onChatClick?: (chat: ChatHistoryItem) => void
  onRenameChat?: (chat: ChatHistoryItem, title: string) => void | Promise<void>
}

// --- チャットパネル ---

export type MaterialChatPanelProps = MaterialChatProps & {
  /** 新規チャット作成 */
  onNewChat?: () => void
  /** パネルを閉じる */
  onClose?: () => void
  /** 最近のチャット一覧（空状態エリア用、直近数件） */
  chats?: ChatHistoryItem[]
  allChats?: ChatHistoryItem[]
  /** チャット項目クリック */
  onChatClick?: (chat: ChatHistoryItem) => void
  onRenameChat?: (chat: ChatHistoryItem, title: string) => void | Promise<void>
}

const noop = () => {}

/**
 * 教材ページのサイドバーに出すチャット。
 *
 * 教材固有のヘッダーと空状態を共通チャットへ追加する。
 */
export function MaterialChatPanel({
  onNewChat,
  onClose,
  chats = [],
  allChats = [],
  onChatClick,
  onRenameChat,
  inputValue = '',
  onInputChange = noop,
  onSubmit = noop,
  messages = [],
  placeholder,
  instructorQuestionDetail,
  ...chatProps
}: MaterialChatPanelProps) {
  const t = useTranslation()
  const inputPlaceholder = placeholder ?? t('material_chat_placeholder')
  const [historyOpen, setHistoryOpen] = useState(false)
  const historyEditingRef = useRef(false)
  const recentChats =
    chats.length > 0 ? (
      <ChatHistoryList
        className="w-full max-w-2xl px-2"
        heading={t('material_chat_recent_heading')}
        chats={chats}
        onChatClick={onChatClick}
        onRenameChat={onRenameChat}
      />
    ) : undefined

  return (
    // 教材と並ぶデスクトップ表示だけ本文を詰める。
    <ChatPanel className="[@media(width>=1024px)]:[&_[data-slot=chat-message-bubble]]:text-sm [@media(width>=1024px)]:[&_[data-slot=chat-message-bubble]]:leading-normal">
      <ChatPanelHeader>
        {(allChats.length > 0 || onNewChat) && (
          <span className="inline-flex items-center rounded-full border border-border glass px-1">
            {allChats.length > 0 && (
              <Popover
                open={historyOpen}
                onOpenChange={(open) => {
                  if (!open && historyEditingRef.current) return
                  setHistoryOpen(open)
                }}
              >
                <PopoverTrigger
                  className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
                  aria-label={t('material_chat_history')}
                >
                  <History className="size-4" />
                </PopoverTrigger>
                <PopoverContent align="start" className="max-h-80 w-72 overflow-y-auto p-2">
                  <ChatHistoryList
                    heading={t('material_chat_history')}
                    chats={allChats}
                    onChatClick={(chat) => {
                      setHistoryOpen(false)
                      onChatClick?.(chat)
                    }}
                    onRenameChat={onRenameChat}
                    onEditingChange={(editing) => {
                      historyEditingRef.current = editing
                    }}
                  />
                </PopoverContent>
              </Popover>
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
            <PanelRightClose className="size-4 rtl:-scale-x-100" />
          </button>
        )}
      </ChatPanelHeader>

      {/* OverlayPanel と safe-area が重ならないよう基準の余白へ戻す。 */}
      <div className="min-h-0 flex-1 [&_[data-slot=chat-screen-footer]]:pb-4">
        <ChatConversation
          {...chatProps}
          messages={messages}
          inputValue={inputValue}
          onInputChange={onInputChange}
          onSubmit={onSubmit}
          placeholder={inputPlaceholder}
          emptyPrompt={t('material_chat_empty')}
          emptyStateFooter={recentChats}
          // 教材サイドバーでは詳細を overlay で開く。
          instructorQuestionDetail={
            instructorQuestionDetail && { ...instructorQuestionDetail, forceOverlay: true }
          }
        />
      </div>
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
  onNewChat,
  chats,
  allChats,
  onChatClick,
  onRenameChat,
  ...chatProps
}: MaterialScreenProps) {
  const t = useTranslation()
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
          <bdi dir="ltr">
            {currentPage} / {totalPages}
          </bdi>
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
      {...chatProps}
      onNewChat={onNewChat}
      onClose={handleTogglePanel}
      chats={chats}
      allChats={allChats}
      onChatClick={onChatClick}
      onRenameChat={onRenameChat}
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
