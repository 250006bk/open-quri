import { useState } from 'react'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, within } from 'storybook/test'
import { ImmersiveLayout } from './ImmersiveLayout'
import {
  ChatPanel,
  ChatPanelHeader,
  ChatPanelMessages,
  ChatPanelFooter,
} from '@/components/ui/chat'
import { ChatMessage } from '@/components/ui/chat-message'
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputActions,
  PromptInputSubmit,
} from '@/components/ui/prompt-input'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  ArrowUp,
  Plus,
  History,
  PanelRightClose,
} from 'lucide-react'

const meta = {
  title: 'Components/layout/ImmersiveLayout',
  component: ImmersiveLayout,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ImmersiveLayout>

export default meta
type Story = StoryObj<typeof meta>

// --- Presentational チャットパネル ---

function MockChatPanel({ onClose }: { onClose?: () => void }) {
  return (
    <ChatPanel>
      <ChatPanelHeader>
        <span className="inline-flex items-center rounded-full border border-border glass px-1">
          <button className="p-2 text-secondary-foreground hover:text-foreground transition-colors">
            <History className="size-4" />
          </button>
          <button className="p-2 text-secondary-foreground hover:text-foreground transition-colors">
            <Plus className="size-4" />
          </button>
        </span>
        {onClose && (
          <button
            onClick={onClose}
            className="inline-flex rounded-full border border-border glass p-2 text-secondary-foreground hover:text-foreground transition-colors"
            aria-label="チャットを閉じる"
          >
            <PanelRightClose className="size-4" />
          </button>
        )}
      </ChatPanelHeader>

      <ChatPanelMessages>
        <div className="space-y-4">
          <ChatMessage role="user">この教材の Attention 機構について質問があります</ChatMessage>
          <ChatMessage role="assistant">
            はい、Attention機構についてお答えします。Attentionは入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。何について詳しく知りたいですか？
          </ChatMessage>
        </div>
      </ChatPanelMessages>

      <ChatPanelFooter>
        <PromptInput onSubmit={(e) => e.preventDefault()}>
          <PromptInputTextarea placeholder="質問を入力…" />
          <PromptInputActions>
            <PromptInputSubmit>
              <ArrowUp className="size-4" />
            </PromptInputSubmit>
          </PromptInputActions>
        </PromptInput>
      </ChatPanelFooter>
    </ChatPanel>
  )
}

// --- 教材閲覧（チャットパネル付き） ---

function MaterialViewerStory({
  direction = 'ltr',
  initiallyOpen = true,
}: {
  readonly direction?: 'ltr' | 'rtl'
  readonly initiallyOpen?: boolean
}) {
  const [panelOpen, setPanelOpen] = useState(initiallyOpen)
  return (
    <DirectionProvider dir={direction}>
      <div dir={direction} className="contents">
        <ImmersiveLayout
          onClose={() => {}}
          headerActions={
            <>
              <button className="p-2 text-secondary-foreground hover:text-foreground transition-colors">
                <ChevronLeft className="size-4 rtl:-scale-x-100" />
              </button>
              <span className="text-xs text-secondary-foreground">
                <bdi dir="ltr">3 / 12</bdi>
              </span>
              <button className="p-2 text-secondary-foreground hover:text-foreground transition-colors">
                <ChevronRight className="size-4 rtl:-scale-x-100" />
              </button>
              <button className="p-2 text-secondary-foreground hover:text-foreground transition-colors">
                <Download className="size-4" />
              </button>
            </>
          }
          sidePanel={<MockChatPanel onClose={() => setPanelOpen(false)} />}
          sidePanelOpen={panelOpen}
          onToggleSidePanel={() => setPanelOpen(!panelOpen)}
        >
          <div className="flex h-full items-center justify-center text-muted-foreground">
            PDF ビューア領域
          </div>
        </ImmersiveLayout>
      </div>
    </DirectionProvider>
  )
}

export const MaterialViewer: Story = {
  render: () => <MaterialViewerStory />,
}

/** RTL ではメイン教材の右側を開始側にし、チャットを左の終了側に置く。 */
export const RightToLeft: Story = {
  render: () => <MaterialViewerStory direction="rtl" />,
}

/** モバイル幅のRTLで補助パネルの配置と、閉じた後のトリガーへのフォーカス復帰を確認する。 */
export const MobileRightToLeft: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <MaterialViewerStory direction="rtl" initiallyOpen={false} />,
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('button', { name: 'パネルを開く' })
    await userEvent.click(trigger)
    const portal = within(canvasElement.ownerDocument.body)
    await expect(portal.getByRole('dialog')).toHaveAttribute('dir', 'rtl')
    await userEvent.keyboard('{Escape}')
    await expect(portal.queryByRole('dialog')).toBeNull()
    await expect(trigger).toHaveFocus()
  },
}

/**
 * モバイル幅（iPhone SE）での没入ビューア。<lg では右パネル（チャット等）が overlay（Radix モーダル）
 * として表示され、背後のコンテンツはスクロールロックされる。フローティング操作バーが上端 safe-area で
 * ノッチに被らないこと、閉じる / パネルトグルが 44px タップ領域になることの確認用。
 *
 * Canvas + viewport ツールバーで iPhone 幅にして確認する。
 *
 * @summary <lg で右パネルが overlay 化する挙動の確認用（iPhone 幅）
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <MaterialViewerStory />,
}

// --- 理解度チェック ---

export const ProbingSession: Story = {
  args: {
    onClose: () => {},
    children: null,
  },
  render: (args) => (
    <ImmersiveLayout {...args}>
      <div className="mx-auto flex h-full max-w-2xl flex-col justify-center gap-8 px-8">
        <div className="text-lg font-medium text-foreground">問題 2 / 5</div>
        <div className="text-foreground">
          Attention機構において、Query・Key・Value
          の3つの行列が果たす役割をそれぞれ簡潔に説明してください。
        </div>
        <textarea
          className="min-h-[120px] rounded-lg border border-input bg-background px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          placeholder="回答を入力..."
        />
        <div className="flex justify-end">
          <button className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-opacity">
            回答する
          </button>
        </div>
      </div>
    </ImmersiveLayout>
  ),
}

// --- 最小構成 ---

export const Minimal: Story = {
  args: {
    onClose: () => {},
    children: (
      <div className="flex h-full items-center justify-center text-muted-foreground">
        コンテンツ領域
      </div>
    ),
  },
}
