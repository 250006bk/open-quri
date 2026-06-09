import type { Meta, StoryObj } from '@storybook/react-vite'
import { ChatMessage, ChatMessageLoading } from '@/components/ui/chat-message'
import { ChatMarkdown } from '@/components/ui/chat-markdown'
import { ChatMessageActions, ChatMessageAction } from '@/components/ui/chat-message-actions'
import { ThumbsUp, ThumbsDown, Copy } from 'lucide-react'

const meta = {
  title: 'UI/ChatMessage',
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

// --- Loading ---

export const Loading: StoryObj = {
  render: () => (
    <div className="space-y-4">
      <ChatMessage role="user">活性化関数の種類は？</ChatMessage>
      <ChatMessageLoading />
    </div>
  ),
}
