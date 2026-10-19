import { useState, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { expect, userEvent, waitFor, within } from 'storybook/test'
import { ExternalLink, FolderOpen } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { MaterialScreen, type MaterialChatProps } from './material-screen'
import type { ChatMessageItem } from '@/features/chat'

const meta = {
  title: 'Screens/MaterialScreen',
  component: MaterialScreen,
  tags: ['autodocs'],
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof MaterialScreen>

export default meta
type Story = StoryObj<typeof meta>

const mockMessages: ChatMessageItem[] = [
  {
    id: '1',
    role: 'user',
    content: 'この教材の Attention 機構について質問があります',
  },
  {
    id: '2',
    role: 'assistant',
    content: `はい、Attention機構についてお答えします。

Attentionは入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。

## ポイント

- **Query**: 何を探しているか
- **Key**: 何が提供できるか
- **Value**: 実際に渡す情報

何について詳しく知りたいですか？`,
  },
]

/** メッセージ付き story で本番同様にフィードバック操作を有効にする。 */
const defaultChatActionProps = {
  onFeedback: () => {},
} satisfies Pick<MaterialChatProps, 'onFeedback'>

function PdfPlaceholder() {
  return (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <div className="text-center">
        <div className="mb-2 text-4xl">📄</div>
        <p>PDF ビューア領域</p>
        <p className="mt-1 text-xs">attention_mechanism.pdf</p>
      </div>
    </div>
  )
}

/** チャットパネル付き教材閲覧（ページ送りあり） */
function WithChatPanelStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  const [page, setPage] = useState(3)
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={page}
      totalPages={12}
      onPrevPage={() => setPage((p) => Math.max(1, p - 1))}
      onNextPage={() => setPage((p) => Math.min(12, p + 1))}
      onDownload={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={mockMessages}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      {...defaultChatActionProps}
      suggestions={['この図を解説して', 'この数式の意味は？', '要約して']}
      onNewChat={() => {}}
      chats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
      ]}
      allChats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
        { id: '3', title: 'Self-Attentionの直感的理解' },
        { id: '4', title: 'Multi-Head Attentionとは' },
      ]}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const WithChatPanel: Story = {
  render: () => <WithChatPanelStory />,
}

/** チャットパネル閉じた状態 */
function PanelClosedStory() {
  const [panelOpen, setPanelOpen] = useState(false)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={1}
      totalPages={12}
      onPrevPage={() => {}}
      onNextPage={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      suggestions={['この図を解説して', 'この数式の意味は？']}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const PanelClosed: Story = {
  render: () => <PanelClosedStory />,
}

/** 空のチャット（サジェスト表示） */
function EmptyChatStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第2回: Transformer アーキテクチャ / lecture_slides.pdf"
      onClose={() => {}}
      currentPage={1}
      totalPages={42}
      onPrevPage={() => {}}
      onNextPage={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      suggestions={['この講義を要約して', '重要なポイントは？', '演習問題を出して']}
      onNewChat={() => {}}
      chats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
      ]}
      allChats={[
        { id: '1', title: 'Transformerの仕組みについて' },
        { id: '2', title: 'Attentionの計算方法' },
        { id: '3', title: 'Self-Attentionの直感的理解' },
        { id: '4', title: 'Multi-Head Attentionとは' },
      ]}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const EmptyChat: Story = {
  render: () => <EmptyChatStory />,
}

/** ストリーミング中 */
function LoadingStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={5}
      totalPages={12}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={mockMessages.slice(0, 1)}
      isLoading
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const Loading: Story = {
  render: () => <LoadingStory />,
}

/** エラー表示 */
function WithErrorStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="第3回: ニューラルネットワーク入門 / attention_mechanism.pdf"
      onClose={() => {}}
      currentPage={3}
      totalPages={12}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={mockMessages}
      error="メッセージの送信に失敗しました。もう一度お試しください。"
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      {...defaultChatActionProps}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const WithError: Story = {
  render: () => <WithErrorStory />,
}

/** ページ送りなし（外部リンク等） */
function NoPaginationStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      title="Attention Is All You Need"
      onClose={() => {}}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    >
      <div className="flex h-full items-center justify-center text-muted-foreground">
        <p>外部コンテンツ埋め込み領域</p>
      </div>
    </MaterialScreen>
  )
}

export const NoPagination: Story = {
  render: () => <NoPaginationStory />,
}

// --- Colab 連携済みノートブック ---

const COLAB_URL = 'https://colab.research.google.com/drive/1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU'
const GOOGLE_DRIVE_URL = 'https://drive.google.com/drive/my-drive'

function NotebookPlaceholder() {
  return (
    <div className="flex h-full items-center justify-center text-muted-foreground">
      <div className="text-center">
        <div className="mb-2 text-4xl">📓</div>
        <p>ノートブックビューア領域</p>
        <p className="mt-1 text-xs">第3回演習_Transformer実装.ipynb</p>
      </div>
    </div>
  )
}

/** ヘッダー操作バーのアイコンリンク。ラベルは tooltip + aria-label で示す */
function HeaderIconLink({ href, label, icon }: { href: string; label: string; icon: ReactNode }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <a
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className="p-2 text-secondary-foreground transition-colors hover:text-foreground tap-target"
        >
          {icon}
        </a>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}

function NotebookWithColabStory({ colabOpened }: { colabOpened: boolean }) {
  const [panelOpen, setPanelOpen] = useState(false)
  const [input, setInput] = useState('')
  return (
    <MaterialScreen
      onClose={() => {}}
      headerActions={
        colabOpened ? (
          <>
            <HeaderIconLink
              href={COLAB_URL}
              label="Colab で開く"
              icon={<ExternalLink className="size-4" />}
            />
            <HeaderIconLink
              href={GOOGLE_DRIVE_URL}
              label="マイドライブを開く"
              icon={<FolderOpen className="size-4" />}
            />
          </>
        ) : undefined
      }
      headerStandaloneActions={
        colabOpened ? undefined : (
          <Button variant="outline" size="sm" asChild>
            <a href={COLAB_URL} target="_blank" rel="noopener noreferrer">
              <ExternalLink className="size-4" />
              Colab で開く
            </a>
          </Button>
        )
      }
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
    >
      <NotebookPlaceholder />
    </MaterialScreen>
  )
}

/**
 * Colab 連携済みノートブックの全画面閲覧。導線が「Colab で開く」1つだけの間は
 * ラベル付きボタンで何ができるかを明示する（新規タブで開く）。
 * ペイン開閉トグルのピルには同居させず、その左に独立して置く。
 *
 * @summary ノートブック全画面のヘッダー Colab 導線（ラベル付きボタン）
 */
export const NotebookWithColabAction: Story = {
  render: () => <NotebookWithColabStory colabOpened={false} />,
  play: async ({ canvas }) => {
    const colabLink = canvas.getByRole('link', { name: 'Colab で開く' })
    await expect(colabLink).toHaveAttribute('href', COLAB_URL)
    await expect(colabLink).toHaveAttribute('target', '_blank')
  },
}

/**
 * このブラウザで一度 Colab を開いたノートブックを再閲覧した状態。
 * 「マイドライブを開く」が加わって導線が2つになったら、ヘッダーが混まないよう
 * どちらもアイコンのみ + tooltip に切り替える。
 *
 * @summary Colab 遷移後のヘッダー（アイコン2つ + tooltip）
 */
export const NotebookWithGoogleDriveLink: Story = {
  render: () => <NotebookWithColabStory colabOpened={true} />,
  play: async ({ canvas }) => {
    const colabLink = canvas.getByRole('link', { name: 'Colab で開く' })
    await expect(colabLink).toHaveAttribute('href', COLAB_URL)
    const googleDriveLink = canvas.getByRole('link', { name: 'マイドライブを開く' })
    await expect(googleDriveLink).toHaveAttribute('href', GOOGLE_DRIVE_URL)
    await expect(googleDriveLink).toHaveAttribute('target', '_blank')
    await userEvent.hover(googleDriveLink)
    // tooltip は portal で描画されるため document.body から探す
    await expect(await within(document.body).findByRole('tooltip')).toHaveTextContent(
      'マイドライブを開く'
    )
  },
}

/**
 * モバイル幅（iPhone SE）での教材閲覧。<lg ではチャットパネルが全高の overlay（Radix モーダル）
 * として表示され、背後の教材ビューアはスクロールロックされる。教材ビューアと操作バーが
 * iPhone 幅に収まること、入力フッターが下端 safe-area で隠れないことの確認用。
 *
 * 注: iOS 固有の dvh / safe-area / 仮想キーボードは Chromium では再現しないため、
 * 本 story は「幅・崩れ」の確認用。実挙動は iOS Simulator で確認する。
 *
 * @summary <lg でチャットパネルが overlay 化する挙動の確認用（iPhone 幅）
 */
export const Mobile: Story = {
  globals: { viewport: { value: 'iphoneSE' } },
  render: () => <WithChatPanelStory />,
}

function RenameChatStory({ saveFails = false }: { saveFails?: boolean }) {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  const [chats, setChats] = useState([
    { id: '1', title: 'Transformerの仕組みについて' },
    { id: '2', title: 'Attentionの計算方法' },
  ])
  return (
    <MaterialScreen
      onClose={() => {}}
      currentPage={1}
      totalPages={42}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={[{ id: 'rename-user', role: 'user', content: 'この教材の要点を教えて' }]}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      onNewChat={() => {}}
      chats={chats}
      allChats={chats}
      onRenameChat={async (chat, title) => {
        if (saveFails) throw new Error('rename failed')
        setChats((prev) => prev.map((c) => (c.id === chat.id ? { ...c, title } : c)))
      }}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

// --- メッセージアクション（メインチャットと同じ機能一式） ---

const messagesWithActions: ChatMessageItem[] = [
  {
    id: '1',
    role: 'user',
    content: 'この教材の Attention 機構について質問があります',
  },
  {
    id: '2',
    role: 'assistant',
    content:
      'Attention は入力シーケンスの各要素間の関連度を計算し、重要な情報に焦点を当てる仕組みです。',
    feedback: 'good',
    citations: [
      {
        title: 'attention_mechanism.pdf',
        excerpt: 'Attention(Q, K, V) = softmax(QK^T / √d_k)V',
        materialId: 'mat-1',
        documentType: 'file',
        pageNumber: 7,
      },
    ],
  },
  {
    id: 'instructor-question-sent-iq-1',
    role: 'instructor_question_status',
    content: '',
    instructorQuestionStatus: 'sent',
    instructorQuestionId: 'iq-1',
  },
]

/** AI 回答の下にコピー / Good・Bad / 講師にも質問するのアクション行と引用元カードが並ぶ状態。 */
function WithMessageActionsStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [input, setInput] = useState('')
  const [feedback, setFeedback] = useState<'good' | 'bad' | null>('good')
  const [openForMessageId, setOpenForMessageId] = useState<string | null>(null)

  return (
    <MaterialScreen
      onClose={() => {}}
      currentPage={7}
      totalPages={12}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={messagesWithActions.map((m) => (m.id === '2' ? { ...m, feedback } : m))}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      onFeedback={(_id, next) => setFeedback(next)}
      onCitationClick={() => {}}
      instructorQuestion={{
        canAskInstructor: true,
        scopeLabel: '第3回: ニューラルネットワーク入門',
        openForMessageId,
        onOpenChange: (messageId, open) => setOpenForMessageId(open ? messageId : null),
        onSubmit: () => setOpenForMessageId(null),
      }}
      instructorQuestionDetail={{
        open: false,
        onOpenChange: () => {},
        detail: null,
        onOpen: () => {},
      }}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const RenameChat: Story = {
  render: () => <RenameChatStory />,
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'チャット履歴' }))
    const page = within(document.body)
    const initialRow = page
      .getByRole('button', { name: 'Transformerの仕組みについて' })
      .closest('.group')
    const initialRowHeight = initialRow?.getBoundingClientRect().height
    await expect(initialRowHeight).toBeGreaterThan(0)
    await userEvent.click(page.getAllByRole('button', { name: /その他の操作/ })[0])
    await userEvent.click(page.getByRole('menuitem', { name: '名前を変更' }))
    const input = page.getByRole('textbox', { name: /の名前を変更$/ })
    await expect(input.closest('.group')?.getBoundingClientRect().height).toBe(initialRowHeight)
    await expect(input).toHaveStyle({ boxShadow: 'none' })
    await expect(input).toHaveClass('selection:bg-muted-foreground/25', 'selection:text-foreground')
    await userEvent.clear(input)
    await userEvent.type(input, 'Attentionの復習{enter}')
    const titleButton = page.getByRole('button', { name: 'Attentionの復習' })
    await waitFor(() => expect(titleButton).toHaveFocus())
    await expect(titleButton).toHaveStyle({ outlineStyle: 'none', textDecorationLine: 'none' })
  },
}

export const RenameChatSaveFailure: Story = {
  render: () => <RenameChatStory saveFails />,
  play: async ({ canvas }) => {
    const page = within(document.body)
    await userEvent.click(canvas.getByRole('button', { name: 'チャット履歴' }))
    await userEvent.click(page.getAllByRole('button', { name: /その他の操作/ })[0])
    await userEvent.click(page.getByRole('menuitem', { name: '名前を変更' }))
    const input = page.getByRole('textbox', { name: /の名前を変更$/ })
    await userEvent.clear(input)
    await userEvent.type(input, '保存に失敗する名前{enter}')
    const dialog = await page.findByRole('dialog', { name: '操作を完了できませんでした' })
    await userEvent.click(within(dialog).getByRole('button', { name: '閉じる' }))
    await expect(page.getByRole('textbox', { name: /の名前を変更$/ })).toHaveValue(
      '保存に失敗する名前'
    )
  },
}

export const WithMessageActions: Story = {
  render: () => <WithMessageActionsStory />,
  play: async ({ canvas }) => {
    const badButton = canvas.getByRole('button', { name: 'Bad' })
    await userEvent.click(badButton)
    await expect(badButton).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(canvas.getByRole('button', { name: '講師にも質問する' }))
    await expect(within(document.body).getByText('講師に質問する')).toBeVisible()
  },
}

/**
 * 講師とのやりとりの詳細パネルを開いた状態。
 * サイドバー幅ではチャット本体を潰さないよう、デスクトップでも overlay で重なる。
 */
function InstructorQuestionDetailStory() {
  const [panelOpen, setPanelOpen] = useState(true)
  const [detailOpen, setDetailOpen] = useState(true)
  const [input, setInput] = useState('')

  return (
    <MaterialScreen
      onClose={() => {}}
      currentPage={7}
      totalPages={12}
      chatPanelOpen={panelOpen}
      onToggleChatPanel={() => setPanelOpen(!panelOpen)}
      messages={messagesWithActions}
      inputValue={input}
      onInputChange={setInput}
      onSubmit={() => setInput('')}
      instructorQuestionDetail={{
        open: detailOpen,
        onOpenChange: setDetailOpen,
        onOpen: () => setDetailOpen(true),
        detail: {
          id: 'iq-1',
          status: 'answered',
          scopeLabel: '第3回: ニューラルネットワーク入門',
          question: 'Attention の計算量が系列長の 2 乗になる理由が分かりません。',
          answer:
            'すべての要素同士の関連度を計算するため、系列長 n に対して n × n の組み合わせが必要になります。',
        },
      }}
    >
      <PdfPlaceholder />
    </MaterialScreen>
  )
}

export const WithInstructorQuestionDetail: Story = {
  render: () => <InstructorQuestionDetailStory />,
  play: async () => {
    const body = within(document.body)
    const dialog = body.getByRole('dialog', { name: '講師への質問' })
    await expect(within(dialog).getByText('講師からの回答')).toBeVisible()
    await userEvent.click(within(dialog).getByRole('button', { name: '閉じる' }))
    await expect(body.queryByRole('dialog', { name: '講師への質問' })).not.toBeInTheDocument()
  },
}
