import { ChatConversation, type ChatConversationProps } from '@/features/chat'

export type ChatScreenProps = ChatConversationProps

/** `/chat` の画面。描画は `ChatConversation` と共有し、この層は `/chat` 固有の合成を足す口として残す。 */
export function ChatScreen(props: ChatScreenProps) {
  return <ChatConversation {...props} />
}
