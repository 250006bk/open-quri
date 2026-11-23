import { createRoot } from 'react-dom/client'
import { ChatMessage } from '@/components/ui/chat-message'
import { ChatMarkdown } from '@/components/ui/chat-markdown'
import { quriFigureExamples } from '@/components/ui/chat-figure/chat-figure.fixtures'
import '../../src/index.css'

const answer = Object.values(quriFigureExamples)
  .map(
    (figure) =>
      `${figure.title}の説明です。\n\n\`\`\`quri-figure\n${JSON.stringify(figure)}\n\`\`\``
  )
  .join('\n\n')

createRoot(document.getElementById('root')!).render(
  <div className="mx-auto max-w-2xl p-4">
    <ChatMessage role="assistant">
      <ChatMarkdown>{answer}</ChatMarkdown>
    </ChatMessage>
  </div>
)
