import { EditableChatList } from '@/components/ui/editable-chat-list'
import type { ChatHistoryItem } from '../types'

export function ChatHistoryList({
  heading,
  chats,
  onChatClick,
  onRenameChat,
  onEditingChange,
  className,
}: {
  heading: string
  chats: ChatHistoryItem[]
  onChatClick?: (chat: ChatHistoryItem) => void
  onRenameChat?: (chat: ChatHistoryItem, title: string) => void | Promise<void>
  onEditingChange?: (editing: boolean) => void
  className?: string
}) {
  if (chats.length === 0) return null

  return (
    <div className={className}>
      <p className="mb-1 text-xs font-medium text-muted-foreground">{heading}</p>
      <EditableChatList
        chats={chats}
        onChatClick={onChatClick}
        onRenameChat={onRenameChat}
        onEditingChange={onEditingChange}
      />
    </div>
  )
}
