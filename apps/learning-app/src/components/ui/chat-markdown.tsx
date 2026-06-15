import ReactMarkdown from 'react-markdown'
import { Children, isValidElement } from 'react'
import type { ReactElement } from 'react'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import 'katex/dist/katex.min.css'
import { CodeBlock } from './code-block'

/**
 * react-markdown の components.pre に渡すレンダラ。
 * fenced code block は <pre><code class="language-xxx">...</code></pre> で来るので、
 * 子要素から言語とコード本文を抽出して CodeBlock に委譲する。
 * react-markdown は fenced code block にしか <pre> を生成しないため、
 * 子要素の type を確認せず CodeBlock に引き渡す。
 * rehypeInlineCodeProperty プラグインなしでブロック/インラインを振り分け可能。
 */
function PreRenderer({ children }: { children?: React.ReactNode }) {
  if (!isValidElement(children)) return <pre>{children}</pre>
  const codeEl = children as ReactElement
  const props = codeEl.props as Record<string, unknown>
  const className = props.className as string | undefined
  const codeChildren = props.children as React.ReactNode
  const language = /language-(\w+)/.exec(className ?? '')?.[1]
  const code = Children.toArray(codeChildren)
    .filter((c): c is string => typeof c === 'string')
    .join('')
    .replace(/\n$/, '')
  return <CodeBlock code={code} language={language} />
}

/**
 * react-markdown の components.code に渡すレンダラ。
 * インラインコードのみがここを通る（fenced code block は PreRenderer が捕捉する）。
 */
function InlineCodeRenderer({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  return <code className={className}>{children}</code>
}

/** チャットメッセージ用 Markdown レンダラー。remark-gfm / remark-math / rehype-katex を一元管理する。 */
export function ChatMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        code: InlineCodeRenderer,
        pre: PreRenderer,
      }}
    >
      {children}
    </ReactMarkdown>
  )
}
