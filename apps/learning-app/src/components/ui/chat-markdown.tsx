import ReactMarkdown from 'react-markdown'
import { Children, isValidElement } from 'react'
import type { ComponentProps } from 'react'
import type { ReactElement } from 'react'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { CodeBlock } from './code-block'

function AutoDirectionParagraph(props: ComponentProps<'p'>) {
  return <p {...props} dir="auto" lang="" />
}

function AutoDirectionHeading(props: ComponentProps<'h1'>) {
  return <h1 {...props} dir="auto" lang="" />
}

function AutoDirectionHeading2(props: ComponentProps<'h2'>) {
  return <h2 {...props} dir="auto" lang="" />
}

function AutoDirectionHeading3(props: ComponentProps<'h3'>) {
  return <h3 {...props} dir="auto" lang="" />
}

function AutoDirectionHeading4(props: ComponentProps<'h4'>) {
  return <h4 {...props} dir="auto" lang="" />
}

function AutoDirectionHeading5(props: ComponentProps<'h5'>) {
  return <h5 {...props} dir="auto" lang="" />
}

function AutoDirectionHeading6(props: ComponentProps<'h6'>) {
  return <h6 {...props} dir="auto" lang="" />
}

function AutoDirectionList(props: ComponentProps<'ul'>) {
  return <ul {...props} dir="auto" lang="" />
}

function AutoDirectionOrderedList(props: ComponentProps<'ol'>) {
  return <ol {...props} dir="auto" lang="" />
}

function AutoDirectionListItem(props: ComponentProps<'li'>) {
  return <li {...props} dir="auto" lang="" />
}

function AutoDirectionBlockquote(props: ComponentProps<'blockquote'>) {
  return <blockquote {...props} dir="auto" lang="" />
}

function AutoDirectionTable(props: ComponentProps<'table'>) {
  return <table {...props} dir="auto" lang="" />
}

function AutoDirectionTableRow(props: ComponentProps<'tr'>) {
  return <tr {...props} dir="auto" lang="" />
}

function AutoDirectionTableCell(props: ComponentProps<'td'>) {
  return <td {...props} dir="auto" lang="" />
}

function AutoDirectionTableHeader(props: ComponentProps<'th'>) {
  return <th {...props} dir="auto" lang="" />
}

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
  return (
    <code className={className} dir="ltr" lang="">
      {children}
    </code>
  )
}

function LinkRenderer({ href, children, ...props }: ComponentProps<'a'>) {
  return (
    <a href={href} {...props}>
      <bdi dir="auto" lang="">
        {children}
      </bdi>
    </a>
  )
}

/** チャットメッセージ用 Markdown レンダラー。remark-gfm / remark-math / rehype-katex を一元管理する。 */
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
        tr: AutoDirectionTableRow,
        td: AutoDirectionTableCell,
        th: AutoDirectionTableHeader,
        a: LinkRenderer,
        code: InlineCodeRenderer,
        pre: PreRenderer,
      }}
    >
      {children}
    </ReactMarkdown>
  )
}
