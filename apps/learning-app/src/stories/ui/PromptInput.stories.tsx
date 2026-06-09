import React, { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
  PromptInputContextPicker,
  PromptInputContextChips,
} from '@/components/ui/prompt-input'
import type { PromptInputContextItem } from '@/components/ui/prompt-input'
import { ChatMessage } from '@/components/ui/chat-message'
import { CornerDownLeft, Paperclip } from 'lucide-react'
import { Button } from '@/components/ui/button'

const meta = {
  title: 'UI/PromptInput',
  component: PromptInput,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PromptInput>

export default meta
type Story = StoryObj<typeof meta>

// --- Default ---

export const Default: Story = {
  render: () => (
    <PromptInput onSubmit={(e) => e.preventDefault()}>
      <PromptInputTextarea placeholder="質問を入力..." />
      <PromptInputActions>
        <PromptInputSubmit>
          <CornerDownLeft className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
  ),
}

// --- With Text ---

export const WithText: Story = {
  render: () => (
    <PromptInput onSubmit={(e) => e.preventDefault()}>
      <PromptInputTextarea
        placeholder="質問を入力..."
        defaultValue="逆伝播法について教えてください。特に連鎖律の役割と、各層での勾配計算の流れを詳しく知りたいです。"
      />
      <PromptInputActions>
        <PromptInputSubmit>
          <CornerDownLeft className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
  ),
}

// --- With Actions ---

export const WithActions: Story = {
  render: () => (
    <PromptInput onSubmit={(e) => e.preventDefault()}>
      <PromptInputTextarea placeholder="質問を入力..." />
      <PromptInputActions>
        <Button variant="ghost" size="icon-sm" aria-label="ファイル添付">
          <Paperclip className="size-4" />
        </Button>
        <PromptInputSubmit>
          <CornerDownLeft className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
  ),
}

// --- With Context Picker ---

const mockAvailableContexts: PromptInputContextItem[] = [
  {
    id: 'mat-1',
    title: '講義スライド',
    description: 'LLM講座 2026 Spring/第2回: Transformer アーキテクチャ',
  },
  {
    id: 'mat-2',
    title: 'Attention Is All You Need',
    description: 'LLM講座 2026 Spring/第2回: Transformer アーキテクチャ',
  },
  {
    id: 'mat-3',
    title: '演習ノートブック',
    description: 'LLM講座 2026 Spring/第2回: Transformer アーキテクチャ',
  },
  {
    id: 'mat-4',
    title: 'コースシラバス',
    description: 'LLM講座 2026 Spring/第1回: LLMの概要と歴史',
  },
  {
    id: 'mat-5',
    title: '参考文献リスト',
    description: 'LLM講座 2026 Spring/第1回: LLMの概要と歴史',
  },
]

function InteractiveContextPicker() {
  const [attached, setAttached] = useState<PromptInputContextItem[]>([mockAvailableContexts[0]])

  return (
    <PromptInput onSubmit={(e) => e.preventDefault()}>
      <PromptInputContextChips
        items={attached}
        onRemove={(id) => setAttached((prev) => prev.filter((i) => i.id !== id))}
      />
      <PromptInputTextarea placeholder="質問を入力..." />
      <PromptInputActions className="justify-between">
        <PromptInputContextPicker
          attached={attached}
          available={mockAvailableContexts}
          onAttach={(item) => setAttached((prev) => [...prev, item])}
          onDetach={(id) => setAttached((prev) => prev.filter((i) => i.id !== id))}
        />
        <PromptInputSubmit>
          <CornerDownLeft className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
  )
}

export const WithContextPicker: Story = {
  render: () => <InteractiveContextPicker />,
}

// --- Disabled ---

export const Disabled: Story = {
  render: () => (
    <PromptInput disabled onSubmit={(e) => e.preventDefault()}>
      <PromptInputTextarea placeholder="応答を待っています..." />
      <PromptInputActions>
        <PromptInputSubmit>
          <CornerDownLeft className="size-4" />
          <span className="sr-only">送信</span>
        </PromptInputSubmit>
      </PromptInputActions>
    </PromptInput>
  ),
}

// --- Overlay on Chat ---

const chatMessages = [
  { role: 'user' as const, text: 'ニューラルネットワークとは何ですか？' },
  {
    role: 'assistant' as const,
    text: 'ニューラルネットワークは、人間の脳の神経回路を模倣した計算モデルです。入力層、隠れ層、出力層から構成され、各層のニューロン間の重みを学習によって調整します。',
  },
  { role: 'user' as const, text: '隠れ層の数はどうやって決めるの？' },
  {
    role: 'assistant' as const,
    text: '隠れ層の数は問題の複雑さに依存します。一般的に、単純な問題では1〜2層、複雑なパターン認識では多層（ディープラーニング）が有効です。過学習に注意しながら実験的に決定することが多いです。',
  },
  { role: 'user' as const, text: '活性化関数にはどんな種類がありますか？' },
  {
    role: 'assistant' as const,
    text: '代表的な活性化関数には以下があります。ReLU（Rectified Linear Unit）は現在最も広く使われており、勾配消失問題を緩和します。Sigmoid は出力を0〜1に圧縮し、確率の出力に適しています。Tanh は-1〜1の範囲で、ゼロ中心の出力が得られます。',
  },
  { role: 'user' as const, text: '過学習を防ぐにはどうすればいい？' },
  {
    role: 'assistant' as const,
    text: '過学習を防ぐ主な手法として、ドロップアウト（学習時にランダムにニューロンを無効化）、正則化（L1/L2ペナルティで重みの大きさを抑制）、早期終了（検証誤差が上昇し始めたら学習を停止）、データ拡張（学習データを人工的に増やす）などがあります。',
  },
  { role: 'user' as const, text: 'バッチ正規化の効果を教えて' },
  {
    role: 'assistant' as const,
    text: 'バッチ正規化は各層の入力を正規化することで、学習を安定させ高速化する手法です。内部共変量シフトを軽減し、より高い学習率を使用できるようになります。また、正則化効果もあるため、ドロップアウトの必要性が減る場合があります。',
  },
]

/** スクロールを最下部にするヘルパー */
function ScrollToBottom({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null)
  React.useEffect(() => {
    ref.current?.scrollTo({ top: ref.current.scrollHeight })
  }, [])
  return (
    <div ref={ref} className="flex-1 space-y-4 overflow-y-auto p-4 pb-36">
      {children}
    </div>
  )
}

export const OverlayOnChat: Story = {
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="relative mx-auto flex h-[420px] max-w-2xl flex-col bg-background">
        <Story />
      </div>
    ),
  ],
  render: () => (
    <>
      <ScrollToBottom>
        {chatMessages.map((m, i) => (
          <ChatMessage key={i} role={m.role}>
            {m.text}
          </ChatMessage>
        ))}
      </ScrollToBottom>

      <div className="absolute inset-x-0 bottom-0 p-4">
        <PromptInput onSubmit={(e) => e.preventDefault()}>
          <PromptInputTextarea placeholder="質問を入力..." />
          <PromptInputActions>
            <PromptInputSubmit>
              <CornerDownLeft className="size-4" />
              <span className="sr-only">送信</span>
            </PromptInputSubmit>
          </PromptInputActions>
        </PromptInput>
      </div>
    </>
  ),
}
