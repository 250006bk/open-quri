import { ChatMarkdown } from '@/components/ui/chat-markdown'

/** テキスト教材の原稿を、チャットの回答と同じ描き方で描く。外の画像は読み込まない */
export function MarkdownArtifactDocument({ markdown }: Readonly<{ markdown: string }>) {
  return (
    <div dir="auto" lang="" className="chat-markdown mx-auto max-w-3xl px-6 py-5 text-sm">
      <ChatMarkdown dataImagesOnly>{markdown}</ChatMarkdown>
    </div>
  )
}
