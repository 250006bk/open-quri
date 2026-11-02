import ReactMarkdown from 'react-markdown'
import { Children, createElement, isValidElement } from 'react'
import type { ComponentProps, JSX, ReactElement } from 'react'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { CodeBlock } from './code-block'

type MarkdownElementProps<Tag extends keyof JSX.IntrinsicElements> = ComponentProps<Tag> & {
  node?: unknown
}

function cleanMarkdownElementProps<Tag extends keyof JSX.IntrinsicElements>(
  props: MarkdownElementProps<Tag>
) {
  const cleanProps = { ...props }
  // react-markdown の AST メタデータを DOM へ渡さない。
  if (cleanProps.node !== undefined) Reflect.deleteProperty(cleanProps, 'node')
  return cleanProps
}

function autoDirection<Tag extends keyof JSX.IntrinsicElements>(tag: Tag) {
  return function AutoDirectionBlock(props: MarkdownElementProps<Tag>) {
    const cleanProps = cleanMarkdownElementProps(props)
    return createElement(tag, { ...cleanProps, dir: 'auto', lang: '' })
  }
}

const AutoDirectionParagraph = autoDirection('p')
const AutoDirectionHeading = autoDirection('h1')
const AutoDirectionHeading2 = autoDirection('h2')
const AutoDirectionHeading3 = autoDirection('h3')
const AutoDirectionHeading4 = autoDirection('h4')
const AutoDirectionHeading5 = autoDirection('h5')
const AutoDirectionHeading6 = autoDirection('h6')
const AutoDirectionList = autoDirection('ul')
const AutoDirectionOrderedList = autoDirection('ol')
const AutoDirectionListItem = autoDirection('li')
const AutoDirectionBlockquote = autoDirection('blockquote')
const AutoDirectionTableCell = autoDirection('td')
const AutoDirectionTableHeader = autoDirection('th')

const AutoDirectionTable = autoDirection('table')

/**
 * react-markdown の components.pre に渡すレンダラ。
 * fenced code block は <pre><code class="language-xxx">...</code></pre> で来るので、
 * 子要素から言語とコード本文を抽出して CodeBlock に委譲する。
 */
function PreRenderer({ children }: { children?: React.ReactNode }) {
  if (!isValidElement(children))
    return (
      <pre dir="ltr" lang="">
        {children}
      </pre>
    )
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

/** インラインコードは本文の方向から独立した LTR のまとまりにする。 */
function InlineCodeRenderer({
  className,
  children,
}: {
  className?: string
  children?: React.ReactNode
}) {
  return (
    <code className={className} dir="ltr" lang="">
      {children}
    </code>
  )
}

function LinkRenderer(props: MarkdownElementProps<'a'>) {
  const cleanProps = cleanMarkdownElementProps(props)
  const { href, children, ...anchorProps } = cleanProps
  return (
    <a href={href} {...anchorProps}>
      <bdi dir="auto" lang="">
        {children}
      </bdi>
    </a>
  )
}

function SpanRenderer(props: MarkdownElementProps<'span'>) {
  const cleanProps = cleanMarkdownElementProps(props)
  const { className, ...spanProps } = cleanProps
  const isMath = className?.split(/\s+/).some((name) => name.startsWith('katex')) ?? false
  return (
    <span
      className={className}
      {...spanProps}
      dir={isMath ? 'ltr' : undefined}
      lang={isMath ? '' : undefined}
    />
  )
}

/** チャットメッセージ用 Markdown レンダラー。 */
export function ChatMarkdown({ children }: { children: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeKatex]}
      components={{
        p: AutoDirectionParagraph,
        h1: AutoDirectionHeading,
        h2: AutoDirectionHeading2,
        h3: AutoDirectionHeading3,
        h4: AutoDirectionHeading4,
        h5: AutoDirectionHeading5,
        h6: AutoDirectionHeading6,
        ul: AutoDirectionList,
        ol: AutoDirectionOrderedList,
        li: AutoDirectionListItem,
        blockquote: AutoDirectionBlockquote,
        table: AutoDirectionTable,
        th: AutoDirectionTableHeader,
        td: AutoDirectionTableCell,
        a: LinkRenderer,
        span: SpanRenderer,
        code: InlineCodeRenderer,
        pre: PreRenderer,
      }}
    >
      {children}
    </ReactMarkdown>
  )
}
