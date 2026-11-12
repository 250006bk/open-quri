import * as React from 'react'
import { MessageCircle } from 'lucide-react'

import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'
import { ChatRenameMenu } from '@/components/ui/chat-rename-menu'
import { EditableTitle } from '@/components/ui/editable-title'

export type EditableChatItem = {
  id: string
  title: string
}

/**
 * チャット履歴行の選択・名前変更・編集終了後のフォーカス復帰を共通化する。
 */
export function EditableChatList<T extends EditableChatItem>({
  chats,
  activeChatId,
  variant = 'history',
  onChatClick,
  onRenameChat,
  onEditingChange,
  className,
}: {
  chats: T[]
  activeChatId?: string
  variant?: 'history' | 'sidebar'
  onChatClick?: (chat: T) => void
  onRenameChat?: (chat: T, title: string) => void | Promise<void>
  onEditingChange?: (editing: boolean) => void
  className?: string
}) {
  const t = useTranslation()
  const [editingId, setEditingId] = React.useState<string | null>(null)
  const titleButtonRefs = React.useRef(new Map<string, HTMLButtonElement>())

  // 名前変更は await の後に確定されるため、再レンダリングが requestAnimationFrame より
  // 後にずれ込み、タイトルボタンが未マウントのままフォーカスが失われることがある。
  // そのためコミット後の effect でフォーカスを戻す。
  const focusAfterEditRef = React.useRef<string | null>(null)

  const endEditing = (chatId: string) => {
    focusAfterEditRef.current = chatId
    setEditingId(null)
    onEditingChange?.(false)
  }

  React.useEffect(() => {
    if (editingId !== null || focusAfterEditRef.current === null) return
    titleButtonRefs.current.get(focusAfterEditRef.current)?.focus()
    focusAfterEditRef.current = null
  }, [editingId])

  const isSidebar = variant === 'sidebar'

  return (
    <div className={cn(isSidebar ? 'flex flex-col gap-0.5' : 'divide-y divide-border', className)}>
      {chats.map((chat) => {
        const isEditing = editingId === chat.id
        return (
          <div
            key={chat.id}
            className={cn(
              'group relative flex w-full items-center text-start text-sm transition-colors hover:text-foreground',
              isSidebar ? 'rounded-lg text-secondary-foreground' : 'text-foreground/80',
              chat.id === activeChatId
                ? 'bg-muted font-medium text-foreground'
                : 'hover:bg-muted has-[[data-state=open]]:bg-muted'
            )}
          >
            {isEditing ? (
              <div
                className={cn(
                  'flex min-w-0 flex-1 items-center',
                  isSidebar ? 'gap-1.5 px-3 py-2' : 'gap-2.5 px-2 py-2.5'
                )}
              >
                <MessageCircle
                  className={cn('size-3.5 shrink-0', !isSidebar && 'text-muted-foreground')}
                />
                <EditableTitle
                  value={chat.title}
                  isEditing
                  inputAriaLabel={t('chat_rename_input_for', { title: chat.title })}
                  onSubmit={(title) => onRenameChat?.(chat, title)}
                  onEditEnd={() => endEditing(chat.id)}
                />
              </div>
            ) : (
              <button
                type="button"
                ref={(node) => {
                  if (node) titleButtonRefs.current.set(chat.id, node)
                  else titleButtonRefs.current.delete(chat.id)
                }}
                onClick={() => onChatClick?.(chat)}
                className={cn(
                  'flex min-w-0 flex-1 items-center text-start outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  isSidebar ? 'gap-1.5 rounded-lg px-3 py-2' : 'gap-2.5 px-2 py-2.5',
                  onRenameChat && 'pe-12 lg:pe-8'
                )}
              >
                <MessageCircle
                  className={cn('size-3.5 shrink-0', !isSidebar && 'text-muted-foreground')}
                />
                <bdi
                  dir="auto"
                  lang=""
                  className="min-w-0 flex-1 overflow-hidden whitespace-nowrap text-start [mask-image:linear-gradient(to_right,black_calc(100%-2rem),transparent)] [&:dir(rtl)]:[mask-image:linear-gradient(to_left,black_calc(100%-2rem),transparent)]"
                >
                  {chat.title}
                </bdi>
              </button>
            )}
            {onRenameChat && editingId === null && (
              <ChatRenameMenu
                ariaLabel={t('chat_more_actions_for', { title: chat.title })}
                className="absolute end-1 top-1/2 -translate-y-1/2"
                onRename={() => {
                  setEditingId(chat.id)
                  onEditingChange?.(true)
                }}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
