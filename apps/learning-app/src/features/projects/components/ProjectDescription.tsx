import { ChatMarkdown } from '@/components/ui/chat-markdown'

/** プロジェクトの説明を、チャットの回答と同じ描き方で描く。もとは AI が書いた文なので、外の画像は読み込まない */
export function ProjectDescription({ markdown }: Readonly<{ markdown: string }>) {
  return (
    <div
      dir="auto"
      lang=""
      className="chat-markdown min-w-0 break-words text-sm [&_table]:block [&_table]:overflow-x-auto [&>:first-child]:mt-0"
    >
      <ChatMarkdown dataImagesOnly>{markdown}</ChatMarkdown>
    </div>
  )
}
