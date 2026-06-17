import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { Expand, MessageCirclePlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ContentPreviewDialog } from '@/components/screen/_shared/content-preview-dialog'
import type { ContentPreviewDialogProps } from '@/components/screen/_shared/content-preview-dialog'
import { ColabActions } from '@/features/course'

/**
 * ボタンクリックでダイアログを開閉するラッパー。
 * Docs ビューでモーダルが覆い被さるのを防ぐ。
 */
function DialogStory({
  buttonLabel = 'プレビューを開く',
  ...props
}: ContentPreviewDialogProps & { buttonLabel?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        {buttonLabel}
      </Button>
      <ContentPreviewDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  )
}

const noop = () => {}

const meta = {
  title: 'Components/screen/_shared/ContentPreviewDialog',
  component: ContentPreviewDialog,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof ContentPreviewDialog>

export default meta
type Story = StoryObj<typeof meta>

const PreviewPlaceholder = () => (
  <div className="flex h-[60vh] items-center justify-center text-sm text-muted-foreground">
    PDFプレビュー領域
  </div>
)

const TITLE = '第1回_DL2026S_人工知能の概要とディープラーニングの意義_DL不可'

const SHORT_EXCERPT =
  '国際的な動き）AI Safety Summit－2023年11月 英国で2023年11月1日～2日にAIセーフティサミットが開催された。'

const LONG_EXCERPT =
  '国際的な動き）AI Safety Summit－2023年11月 英国で2023年11月1日～2日にAIセーフティサミットが開催された。米国、中国、EU、日本のほか、中東、アフリカ諸国も含めた29カ国・地域による、共同宣言「AI安全に関するブレッチリー宣言」も公表された。 サミット全体の総括 概要 - フロンティアAIの安全性に関する国際協力のための前進プロセスを提示：誤用、コントロール問題、予期せぬリスクの管理 - 各国が最前線AIの潜在的な悪影響が特に切迫した課題と認識。 - 今後発表される予定の「フロンティアAI科学の最新状況報告書」を通じて科学に基づいた共通理解を促進。 - モデル能力の評価や、ガバナンス文援に向けた新たな基準の開発など。 AIの安全性に関する研究での潜在的な協力分野を特定：安全検査に関する成果再現で示した計画に合意。 - 各国の状況に応じて、国家主導の評価や安全性に関する研究を進めると共に、国際的な連携も積極的に推進する開発プロジェクトへ適切な評価と検査を経ることに合意。 - 英国はAIセーフティ機関を設置し、公的部門のAI安全機構の設立を推進。AIの設計、開発、実施、利用が包括的な手法で行われる必要性に合意。 英国政府は、サミットに合わせて国内のスーパーコンピュータへの投資やアフリカ諸国へのAI関連の支援なども併せて発表している。'

const ExcerptBlock = ({ text }: { text: string }) => (
  <blockquote className="max-h-32 w-full overflow-y-auto border-l-2 border-muted-foreground/30 pl-3 text-sm text-foreground">
    {text}
  </blockquote>
)

// --- デフォルトアクション ---

/**
 * デフォルトのフッターボタン（チャットに追加 / 全画面で見る）が表示される基本形。
 *
 * @summary 教材プレビューの基本表示
 */
export const Default: Story = {
  render: () => (
    <DialogStory
      title={TITLE}
      preview={<PreviewPlaceholder />}
      onAddToContext={noop}
      onOpen={noop}
    />
  ),
}

// --- excerpt 表示（引用元プレビュー） ---

/**
 * 引用元クリック時に短い excerpt が表示されるケース。
 *
 * @summary 短い excerpt の引用表示
 */
export const WithShortExcerpt: Story = {
  render: () => (
    <DialogStory
      title={TITLE}
      preview={<PreviewPlaceholder />}
      actions={<ExcerptBlock text={SHORT_EXCERPT} />}
    />
  ),
}

/**
 * 長い excerpt でもモーダル内にスクロール収まることを確認するケース。
 * 修正前はモーダル外にはみ出していた。
 *
 * @summary 長い excerpt のスクロール表示（表示崩れ修正の確認用）
 */
export const WithLongExcerpt: Story = {
  render: () => (
    <DialogStory
      title={TITLE}
      preview={<PreviewPlaceholder />}
      actions={<ExcerptBlock text={LONG_EXCERPT} />}
    />
  ),
}

// --- プレビューなし ---

/**
 * プレビュー領域が空のとき「プレビューなし」プレースホルダーが表示される。
 *
 * @summary プレビュー未対応教材の表示
 */
export const NoPreview: Story = {
  render: () => <DialogStory title={TITLE} onAddToContext={noop} onOpen={noop} />,
}

// --- Colab 連携済みノートブック ---

const NOTEBOOK_TITLE = '第3回演習_Transformer実装.ipynb'
const COLAB_URL = 'https://colab.research.google.com/drive/1ud1Qqea58a_dstGbiPvdOSFh90n2x0IU'

const NotebookPreviewPlaceholder = () => (
  <div className="flex h-[40vh] items-center justify-center text-sm text-muted-foreground">
    ノートブックプレビュー領域
  </div>
)

const ColabFooter = ({ colabOpened }: { colabOpened: boolean }) => (
  <>
    <Button variant="outline">
      <MessageCirclePlus className="size-4" />
      チャットに追加
    </Button>
    <div className="flex items-center gap-2">
      <ColabActions colabUrl={COLAB_URL} colabOpened={colabOpened} />
      <Button>
        <Expand className="size-4" />
        全画面で見る
      </Button>
    </div>
  </>
)

/**
 * Google ドライブ URL が紐づいたノートブック教材のプレビュー。
 * Quri 内で全画面で見る既存の主アクションはそのまま残し、その左に
 * 「Colab で開く」（新規タブ）を直置きのボタンで並べる。
 *
 * @summary Colab 連携済みノートブックのプレビュー
 */
export const NotebookWithColabAction: Story = {
  render: () => (
    <DialogStory
      title={NOTEBOOK_TITLE}
      description="Notebook"
      preview={<NotebookPreviewPlaceholder />}
      actions={<ColabFooter colabOpened={false} />}
    />
  ),
}

/**
 * このブラウザで一度 Colab を開いたノートブックを再閲覧したときのプレビュー。
 * 「Googleドライブを開く」が加わって選択肢が2つになるので「...」メニューに折り込む
 * （全画面で見るは主アクションのまま）。
 *
 * @summary Colab 遷移後のプレビュー（Google ドライブ導線つき）
 */
export const NotebookWithGoogleDriveLink: Story = {
  render: () => (
    <DialogStory
      title={NOTEBOOK_TITLE}
      description="Notebook"
      preview={<NotebookPreviewPlaceholder />}
      actions={<ColabFooter colabOpened={true} />}
    />
  ),
}
