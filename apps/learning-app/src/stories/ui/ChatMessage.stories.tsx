import { useState, type ReactNode } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatMessage, ChatMessageLoading } from '@/components/ui/chat-message'
import { ChatMarkdown } from '@/components/ui/chat-markdown'
import { ChatMessageActions, ChatMessageAction } from '@/components/ui/chat-message-actions'
import { InstructorQuestionPopover } from '@/features/chat'
import { useTranslation } from '@/i18n/messages'
import { ThumbsUp, ThumbsDown, Copy } from 'lucide-react'

const meta = {
  title: 'Components/ui/ChatMessage',
  component: ChatMessage,
  tags: ['autodocs'],
  parameters: { layout: 'padded' },
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-2xl space-y-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ChatMessage>

export default meta
type Story = StoryObj<typeof meta>

// --- Basic ---

export const UserMessage: Story = {
  args: {
    role: 'user',
    children: '逆伝播法について教えて',
  },
}

export const AssistantMessage: Story = {
  args: {
    role: 'assistant',
    children:
      '逆伝播法（Backpropagation）は、ニューラルネットワークの学習において最も重要なアルゴリズムの一つです。出力層から入力層に向かって誤差を伝播させ、各重みの勾配を効率的に計算します。',
  },
}

// --- Markdown ---

export const AssistantWithMarkdown: Story = {
  args: {
    role: 'assistant',
  },
  render: (args) => (
    <ChatMessage {...args}>
      <p>逆伝播法のポイントは以下の通りです：</p>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        <li>
          <strong>連鎖律</strong>を使って勾配を計算
        </li>
        <li>出力層から入力層へ逆方向に伝播</li>
        <li>各層の重みを勾配降下法で更新</li>
      </ul>
      <pre className="mt-3 rounded-lg bg-muted p-3 text-sm">
        <code>{`loss = criterion(output, target)
loss.backward()
optimizer.step()`}</code>
      </pre>
    </ChatMessage>
  ),
}

// --- Feedback Actions ---

/**
 * フィードバック未選択状態。AI 応答の初期状態で、Good/Bad どちらも選ばれていない。
 *
 * @summary フィードバック未選択のアシスタントメッセージ
 */
export const FeedbackUnselected: StoryObj = {
  render: () => (
    <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good">
          <ThumbsUp className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad">
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
  ),
}

/**
 * Good フィードバック選択中。ユーザーが Good をタップした後の表示で、
 * アクティブなボタンがアクセントカラーと塗りつぶしアイコンでハイライトされる。再押下で解除できる。
 *
 * @summary Good フィードバックが選択されている状態
 */
export const FeedbackGoodSelected: StoryObj = {
  render: () => (
    <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good" active>
          <ThumbsUp className="size-3.5" fill="currentColor" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad">
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
  ),
}

/**
 * Bad フィードバック選択中。ユーザーが Bad をタップした後の表示。
 * Good 選択中に Bad を押すと上書きされ、Bad 再押下で解除される。
 *
 * @summary Bad フィードバックが選択されている状態
 */
export const FeedbackBadSelected: StoryObj = {
  render: () => (
    <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good">
          <ThumbsUp className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad" active>
          <ThumbsDown className="size-3.5" fill="currentColor" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
  ),
}

/**
 * フィードバック保存中。API 呼び出しが完了するまで Good/Bad の再押下を抑止し、
 * 連打によるレース状態を防ぐ。コピーはフィードバックと独立しているため常時有効。
 *
 * @summary フィードバック保存中（ボタンが disabled）
 */
export const FeedbackPending: StoryObj = {
  render: () => (
    <ChatMessage role="assistant">
      <p>
        学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01
        の範囲から始め、学習曲線を観察しながら調整します。
      </p>
      <ChatMessageActions>
        <ChatMessageAction label="Good" active disabled>
          <ThumbsUp className="size-3.5" fill="currentColor" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad" disabled>
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
      </ChatMessageActions>
    </ChatMessage>
  ),
}

// --- Ask Instructor Action ---

const askInstructorMessage =
  '学習率の選択はモデルの収束性に大きく影響します。一般的には 0.001〜0.01 の範囲から始め、学習曲線を観察しながら調整します。'

/** フィードバック・コピーと並べた、AI 回答下のアクション行の文脈で popover を描画する。 */
function AskInstructorActions({ popover }: { popover: ReactNode }) {
  return (
    <ChatMessage role="assistant">
      <p>{askInstructorMessage}</p>
      <ChatMessageActions>
        <ChatMessageAction label="Good">
          <ThumbsUp className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="Bad">
          <ThumbsDown className="size-3.5" />
        </ChatMessageAction>
        <ChatMessageAction label="コピー">
          <Copy className="size-3.5" />
        </ChatMessageAction>
        {popover}
      </ChatMessageActions>
    </ChatMessage>
  )
}

/**
 * 「講師にも質問する」（送信可）。アクション行のアイコンボタンを押すと近傍に Popover が開き、
 * 質問の既定値（その回答に対応する自分の質問）を編集して送信 → 確認ビューまで試せる。
 *
 * @summary 講師にも質問するアクション（送信可・送信フローを試せる）
 */
export const AskInstructor: StoryObj = {
  render: () => <AskInstructorStory />,
}

function AskInstructorStory() {
  const [open, setOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  return (
    <AskInstructorActions
      popover={
        <InstructorQuestionPopover
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            if (!next) setSubmitted(false)
          }}
          canAskInstructor
          scopeLabel="LLM講座 2026 Spring / 第3回"
          initialQuestion="学習率の決め方について教えてください"
          isSubmitting={submitting}
          submitted={submitted}
          onSubmit={() => {
            // story 上は送信成功をシミュレートする。
            setSubmitting(true)
            window.setTimeout(() => {
              setSubmitting(false)
              setSubmitted(true)
            }, 600)
          }}
        />
      }
    />
  )
}

/**
 * スレッドにスコープが無く送信できない状態。ボタンは無効表示になり、
 * hover でスコープを選ぶと質問できる旨を tooltip で示す。
 *
 * @summary スコープ未設定で押せない（理由を tooltip 表示）
 */
export const AskInstructorNoScope: StoryObj = {
  render: () => <AskInstructorNoScopeStory />,
}

function AskInstructorNoScopeStory() {
  const t = useTranslation()
  return (
    <AskInstructorActions
      popover={
        <InstructorQuestionPopover
          open={false}
          onOpenChange={() => {}}
          canAskInstructor={false}
          disabledReason={t('chat_ask_instructor_scope_required')}
          initialQuestion=""
          onSubmit={() => {}}
        />
      }
    />
  )
}

/**
 * オープンな（未回答の）質問が既にあり送信できない状態。ボタンは無効表示になり、
 * hover で回答待ちである旨を tooltip で示す（1スレッド1オープンの不変条件）。
 *
 * @summary 回答待ち中で押せない（理由を tooltip 表示）
 */
export const AskInstructorPending: StoryObj = {
  render: () => <AskInstructorPendingStory />,
}

function AskInstructorPendingStory() {
  const t = useTranslation()
  return (
    <AskInstructorActions
      popover={
        <InstructorQuestionPopover
          open={false}
          onOpenChange={() => {}}
          canAskInstructor={false}
          disabledReason={t('chat_ask_instructor_pending_reason')}
          initialQuestion=""
          onSubmit={() => {}}
        />
      }
    />
  )
}

// --- Conversation ---

export const Conversation: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">ニューラルネットワークとは何ですか？</ChatMessage>
      <ChatMessage role="assistant">
        ニューラルネットワークは、人間の脳の神経回路を模倣した計算モデルです。入力層、隠れ層、出力層から構成され、各層のニューロン間の重みを学習によって調整します。
      </ChatMessage>
      <ChatMessage role="user">隠れ層の数はどうやって決めるの？</ChatMessage>
      <ChatMessage role="assistant">
        隠れ層の数は問題の複雑さに依存します。一般的に、単純な問題では1〜2層、複雑なパターン認識では多層（ディープラーニング）が有効です。過学習に注意しながら実験的に決定することが多いです。
      </ChatMessage>
    </div>
  ),
}

// --- Long URL ---

/**
 * ユーザーメッセージ（バブル）内の長いURLが折り返されることを確認するストーリー。
 * max-width: 85% のバブル内で overflow-wrap が効いていることを検証できる。
 *
 * @summary ユーザーバブル内の長いURLが折り返される
 */
export const UserMessageLongUrl: StoryObj = {
  args: {
    role: 'user',
    children:
      'この記事が参考になりました：https://www.example.com/very/long/path/that/exceeds/the/bubble/width/and/should/wrap/properly/instead/of/overflowing/the/container/boundary?query=parameter&another=value&token=abcdef1234567890',
  },
}

/**
 * アシスタントメッセージ内の長いURLがMarkdownレンダリング後も正しく折り返されることを確認するストーリー。
 * overflow-wrap / word-break の効果を視覚的に検証できる。
 *
 * @summary アシスタントメッセージ内の長いURLが折り返される
 */
export const AssistantMessageLongUrl: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">参考になるURLを教えて</ChatMessage>
      <ChatMessage role="assistant">
        <ChatMarkdown>
          {`以下のリンクを参照してください：

https://www.example.com/very/long/path/that/exceeds/the/bubble/width/and/should/wrap/properly/instead/of/overflowing/the/container/boundary?query=parameter&another=value&token=abcdef1234567890

また、Markdownリンクも正しく折り返されます：

[長いリンクテキストの例](https://www.example.com/another/extremely/long/url/path/to/verify/that/markdown/links/also/break/correctly/within/the/chat/bubble/boundary)

通常のテキストと混在する場合も問題ありません。詳細は https://developer.mozilla.org/ja/docs/Web/CSS/overflow-wrap を参照してください。`}
        </ChatMarkdown>
      </ChatMessage>
    </div>
  ),
}

// --- Math Rendering ---

/**
 * インライン数式 ($...$) とディスプレイ数式 ($$...$$) が
 * KaTeX で2次元レンダリングされることを確認するストーリー。
 *
 * @summary 数式のLaTeXレンダリング確認
 */
export const MathFormulas: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">逆伝播法の数式を教えて</ChatMessage>
      <ChatMessage role="assistant">
        <ChatMarkdown>
          {`逆伝播法では連鎖律を使って勾配を計算します。

インライン数式の例: 損失関数 $L = \\frac{1}{2}(y - \\hat{y})^2$

重みの更新式（ディスプレイ数式）:

$$w_{ij}^{(l)} := w_{ij}^{(l)} - \\eta \\frac{\\partial L}{\\partial w_{ij}^{(l)}}$$

ここで $\\eta$ は学習率、$l$ は層のインデックスです。

活性化関数としてシグモイド関数 $\\sigma(x) = \\frac{1}{1 + e^{-x}}$ を使う場合：

$$\\frac{\\partial L}{\\partial w_{ij}^{(l)}} = \\delta_j^{(l)} \\cdot a_i^{(l-1)}$$`}
        </ChatMarkdown>
      </ChatMessage>
    </div>
  ),
}

/**
 * 狭いチャットでも長い数式の末尾まで読め、分数や根号が欠けない状態。
 *
 * @summary モバイル幅での長いインライン数式
 */
export const LongInlineMath: StoryObj = {
  render: () => (
    <ChatMessage role="assistant">
      <ChatMarkdown>
        {String.raw`短い式 $x^2 + y^2 = z^2$ は文章の途中にあります。

長い式 $\displaystyle \frac{a_1+a_2+a_3+a_4+a_5+a_6+a_7+a_8+a_9+a_{10}+a_{11}+a_{12}}{\sqrt{1+\frac{x_1^2+x_2^2}{1+y_1^2+y_2^2}}}$ の続きです。

背の高い式 $\displaystyle \sum_{i=1}^{n} \frac{\sqrt{\frac{x_i^2+1}{y_i^2+1}}}{1+\frac{1}{1+x_i}}$ も読めます。

ブロック数式:

$$
\displaystyle \frac{a_1+a_2+a_3+a_4+a_5+a_6+a_7+a_8+a_9+a_{10}+a_{11}+a_{12}}{1+x^2}
$$`}
      </ChatMarkdown>
    </ChatMessage>
  ),
}

// --- Code Blocks ---

/**
 * アシスタント応答に含まれるコードブロック（Python, TypeScript 等）が
 * シンタックスハイライトされ、各ブロックに個別のコピーボタンが表示される。
 * インラインコード（`foo`）は従来の簡易表示のまま。
 *
 * @summary シンタックスハイライト付きコードブロックとコピーボタン
 */
export const CodeBlocks: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">Python のサンプルコードを見せて</ChatMessage>
      <ChatMessage role="assistant">
        <ChatMarkdown>
          {`以下が Python の例です。

\`\`\`python
def fibonacci(n: int) -> list[int]:
    """n 番目までのフィボナッチ数列を返す"""
    if n <= 0:
        return []
    seq = [0, 1]
    for i in range(2, n):
        seq.append(seq[i - 1] + seq[i - 2])
    return seq[:n]
\`\`\`

TypeScript の型定義の例：

\`\`\`typescript
interface User {
  id: string
  name: string
  email: string
}

type UserList = User[]
\`\`\`

インラインコード \`console.log("hello")\` は従来どおりです。`}
        </ChatMarkdown>
      </ChatMessage>
    </div>
  ),
}

// --- Loading ---

export const Loading: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">活性化関数の種類は？</ChatMessage>
      <ChatMessageLoading />
    </div>
  ),
}
