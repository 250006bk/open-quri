import { useState, useCallback, useEffect, useMemo } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import type { HighlighterCore } from 'shiki/core'
import { Check, Copy, Code } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCopiedFlag } from '@/lib/useCopiedFlag'
import { useTranslation } from '@/i18n/messages'

export interface CodeBlockProps {
  /** ハイライト対象のソースコード（末尾改行はトリム済みで渡す想定） */
  code: string
  /** 言語識別子（例: 'python'）。未指定なら言語非依存のプレーン表示。 */
  language?: string
}

let highlighterPromise: Promise<HighlighterCore> | null = null

function getHighlighter(): Promise<HighlighterCore> {
  if (!highlighterPromise) {
    highlighterPromise = createHighlighterCore({
      themes: [import('@shikijs/themes/github-light'), import('@shikijs/themes/github-dark')],
      langs: [
        // 教材チャットで出現が想定される主要言語のみバンドル
        import('@shikijs/langs/python'),
        import('@shikijs/langs/javascript'),
        import('@shikijs/langs/jsx'),
        import('@shikijs/langs/typescript'),
        import('@shikijs/langs/tsx'),
        import('@shikijs/langs/json'),
        import('@shikijs/langs/bash'),
        import('@shikijs/langs/html'),
        import('@shikijs/langs/css'),
        import('@shikijs/langs/sql'),
        import('@shikijs/langs/java'),
        import('@shikijs/langs/cpp'),
        import('@shikijs/langs/markdown'),
        import('@shikijs/langs/yaml'),
        import('@shikijs/langs/rust'),
        import('@shikijs/langs/go'),
      ],
      engine: createJavaScriptRegexEngine(),
    }).catch((e) => {
      // reject をキャッシュすると以後ずっとプレーン表示になるため、null に戻して次回に再試行する
      highlighterPromise = null
      throw e
    })
  }
  return highlighterPromise
}

/** code-block-plain で `.chat-markdown pre:not(.shiki)` の margin を外し、親の枠の内側に隙間を作らない */
function PlainCodeFallback({ code }: { code: string }) {
  return (
    <pre dir="ltr" lang="" className="code-block-plain overflow-x-auto bg-muted p-4 text-sm">
      <code dir="ltr" lang="" style={{ fontFamily: 'var(--font-mono)' }}>
        {code}
      </code>
    </pre>
  )
}

/** シンタックスハイライト付きコードブロック。テーマ切替はストアに依存せず CSS で行う */
export function CodeBlock({ code, language }: CodeBlockProps) {
  const t = useTranslation()
  const [copied, markCopied] = useCopiedFlag()
  const [highlighter, setHighlighter] = useState<HighlighterCore | null>(null)

  useEffect(() => {
    let cancelled = false
    getHighlighter()
      .then((h) => {
        if (!cancelled) setHighlighter(h)
      })
      .catch(() => {
        // プレーン表示のままにする。キャッシュはクリア済みなので次のマウントで再試行される
      })
    return () => {
      cancelled = true
    }
  }, [])

  // ShikiHighlighter の非同期ハイライトでは中身が一瞬消えてちらつくため、ロード済みの highlighter で同期的に描画する
  const highlightedHtml = useMemo(() => {
    if (!highlighter) return null
    // 未ロード言語はハイライトできないため text フォールバックへ degrade
    const loadedLangs = highlighter.getLoadedLanguages()
    const safeLang = language && loadedLangs.includes(language) ? language : 'text'
    return highlighter.codeToHtml(code, {
      lang: safeLang,
      themes: { light: 'github-light', dark: 'github-dark' },
      defaultColor: 'light',
    })
  }, [code, language, highlighter])

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(code)
    } catch {
      // クリップボード API 非対応または拒否。成功時と同じフィードバックを返す。
    }
    markCopied()
  }, [code, markCopied])

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-border">
      {/* ヘッダー: 左に言語名、右にコピーアイコン */}
      <div className="flex items-center justify-between border-b border-border bg-muted px-4 py-1.5">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Code className="size-3.5" />
          <span>{language ?? t('chat_code_block_text')}</span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          aria-label={copied ? t('chat_code_copied') : t('chat_copy_code')}
          className={cn(
            'inline-flex items-center justify-center rounded-full',
            'border border-border glass hover:bg-secondary',
            'size-7 p-0',
            'text-secondary-foreground transition-colors hover:text-foreground'
          )}
        >
          {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
        </button>
      </div>
      {/* コード本文: ハイライター準備中はプレーンフォールバックを表示 */}
      {highlightedHtml !== null ? (
        <ErrorBoundary resetKeys={[code]} fallback={<PlainCodeFallback code={code} />}>
          <div
            dir="ltr"
            lang=""
            className="chat-shiki text-sm"
            dangerouslySetInnerHTML={{ __html: highlightedHtml }}
          />
        </ErrorBoundary>
      ) : (
        <PlainCodeFallback code={code} />
      )}
    </div>
  )
}
