import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'

import { useTranslation } from '@/i18n/messages'
import { InstructorQuestionCoachmark } from './InstructorQuestionCoachmark'
import {
  InstructorQuestionPopover,
  type InstructorQuestionPopoverProps,
} from './InstructorQuestionPopover'

const SAMPLE_QUESTION =
  '誤差逆伝播の連鎖律の部分がまだ腑に落ちません。具体例で順を追って説明してもらえますか？'
const SAMPLE_SCOPE = '機械学習入門 / 第3回 ニューラルネットワーク基礎'

/**
 * 「講師にも質問する」ボタン + 送信フォーム。AI 回答下のアクション行に置き、押すとボタン近傍に
 * Popover でフォームを開く。スコープ未設定 / オープンな質問がある間は aria-disabled + tooltip で
 * 理由を示す。送信・エラー処理は ChatPage が担う presentational コンポーネント。
 */
const meta = {
  title: 'Components/chat/InstructorQuestionPopover',
  component: InstructorQuestionPopover,
  tags: ['autodocs'],
  parameters: { layout: 'centered' },
} satisfies Meta<typeof InstructorQuestionPopover>

export default meta
type Story = StoryObj<typeof meta>

/** 開閉を保持するハーネス。defaultOpen=true で最初からフォームを開く (Docs / 視覚確認用)。 */
function Harness({
  defaultOpen = false,
  ...props
}: InstructorQuestionPopoverProps & { defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <div className="p-10">
      <InstructorQuestionPopover {...props} open={open} onOpenChange={setOpen} />
    </div>
  )
}

function HighlightedHarness(props: InstructorQuestionPopoverProps) {
  const [open, setOpen] = useState(false)
  const [coachmarkVisible, setCoachmarkVisible] = useState(true)

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen)
    if (nextOpen) setCoachmarkVisible(false)
  }

  return (
    <div className="flex flex-col items-start gap-2 p-10">
      <InstructorQuestionPopover
        {...props}
        open={open}
        onOpenChange={handleOpenChange}
        highlighted={coachmarkVisible}
      />
      {coachmarkVisible && (
        <InstructorQuestionCoachmark onDismiss={() => setCoachmarkVisible(false)} />
      )}
    </div>
  )
}

/** 送信可能・閉じた状態 (アクション行に出る入口)。クリックで Popover が開く。 */
export const Default: Story = {
  render: (args) => <Harness {...args} />,
  args: {
    canAskInstructor: true,
    scopeLabel: SAMPLE_SCOPE,
    initialQuestion: SAMPLE_QUESTION,
    onSubmit: () => {},
  },
}

export const Highlighted: Story = {
  // カードを外すと ✋ の aria-describedby が参照先を失う。
  render: (args) => <HighlightedHarness {...args} />,
  args: {
    canAskInstructor: true,
    scopeLabel: SAMPLE_SCOPE,
    initialQuestion: SAMPLE_QUESTION,
    highlighted: true,
    onSubmit: () => {},
  },
  parameters: {
    docs: {
      description: {
        story: '初回案内の表示中は✋をアクセント色にし、案内カードとの関係を示す。',
      },
    },
  },
}

/** Popover を開いた状態 (送信フォーム)。 */
export const Open: Story = {
  render: (args) => <Harness {...args} defaultOpen />,
  args: {
    canAskInstructor: true,
    scopeLabel: SAMPLE_SCOPE,
    initialQuestion: SAMPLE_QUESTION,
    onSubmit: () => {},
  },
}

/** スコープ未設定: 押せず、tooltip で理由を表示する (hover/focus で表示)。 */
export const DisabledScopeMissing: Story = {
  render: (args) => <DisabledScopeMissingHarness {...args} />,
  args: {
    canAskInstructor: false,
    initialQuestion: SAMPLE_QUESTION,
    onSubmit: () => {},
  },
}

function DisabledScopeMissingHarness(args: InstructorQuestionPopoverProps) {
  const t = useTranslation()
  return <Harness {...args} disabledReason={t('chat_ask_instructor_scope_required')} />
}

/** オープンな質問あり (1スレッド1オープン): 押せず、回答待ちの旨を tooltip で表示する。 */
export const DisabledPending: Story = {
  render: (args) => <DisabledPendingHarness {...args} />,
  args: {
    canAskInstructor: false,
    initialQuestion: SAMPLE_QUESTION,
    onSubmit: () => {},
  },
}

function DisabledPendingHarness(args: InstructorQuestionPopoverProps) {
  const t = useTranslation()
  return <Harness {...args} disabledReason={t('chat_ask_instructor_pending_reason')} />
}

/** 送信中: 入力・送信を無効化し、閉じさせない。 */
export const Submitting: Story = {
  render: (args) => <Harness {...args} defaultOpen />,
  args: {
    canAskInstructor: true,
    scopeLabel: SAMPLE_SCOPE,
    initialQuestion: SAMPLE_QUESTION,
    isSubmitting: true,
    onSubmit: () => {},
  },
}

/** バリデーションエラー (422): フィールド近傍に inline 表示する。 */
export const ValidationError: Story = {
  render: (args) => <Harness {...args} defaultOpen />,
  args: {
    canAskInstructor: true,
    scopeLabel: SAMPLE_SCOPE,
    initialQuestion: '',
    validationError: '質問文を入力してください。',
    onSubmit: () => {},
  },
}

/** 送信成功(201)後の確認ビュー: ベストエフォート対応 (返信は保証しない) である旨を伝える。 */
export const Sent: Story = {
  render: (args) => <Harness {...args} defaultOpen />,
  args: {
    canAskInstructor: true,
    scopeLabel: SAMPLE_SCOPE,
    initialQuestion: SAMPLE_QUESTION,
    submitted: true,
    onSubmit: () => {},
  },
}
