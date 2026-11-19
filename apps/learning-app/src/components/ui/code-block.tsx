import { useState, useCallback, useEffect, useMemo, useRef } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { createHighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'
import type { HighlighterCore } from 'shiki/core'
import { Check, Copy, Code } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'

export interface CodeBlockProps {
  /** ハイライト対象のソースコード（末尾改行はトリム済みで渡す想定） */
  code: string
  /** 言語識別子（例: 'python'）。未指定なら言語非依存のプレーン表示。 */
  language?: string
}

/**
 * モジュールレベルで HighlighterCore を遅延生成・キャッシュする。
 * 全言語バンドルを含まないため、教材チャットで出現が想定される
 * 言語だけを動的 import（遅延チャンク）で列挙してバンドルサイズを抑える。
 */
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
      // reject をキャッシュすると以後ずっとプレーン表示になるため、
      // 失敗時は null に戻して次回のレンダリングで再試行できるようにする。
      highlighterPromise = null
      throw e
    })
  }
  return highlighterPromise
}

/**
 * ハイライトなしのプレーン表示。loading 中とハイライト失敗時の両方で使う。
 * code-block-plain クラスで index.css の `.chat-markdown pre:not(.shiki)` ルールから除外する。
 * 同ルールが components レイヤーに入った現在、background / padding / overflow-x は
 * utility (`bg-muted p-4 overflow-x-auto`) が勝つため、除外の残る役割は
 * `margin: 0.75em 0` を防ぐことだけ（親の rounded-lg 枠の内側に上下の隙間が入るのを防ぐ）。
 */
function PlainCodeFallback({ code }: { code: string }) {
  return (
    <pre dir="ltr" lang="" className="code-block-plain overflow-x-auto bg-muted p-4 text-sm">
      <code dir="ltr" lang="" style={{ fontFamily: 'var(--font-mono)' }}>
        {code}
      </code>
    </pre>
  )
}

/**
 * シンタックスハイライト付きコードブロック。
 * ChatGPT 風の角丸コンテナ + ヘッダー（言語名 + コピーアイコン）を持つ。
 * テーマ切替は CSS で実現（Zustand 非依存）。
 * ちらつきを防ぐため ShikiHighlighter コンポーネントではなく
 * ロード済み highlighter から codeToHtml を同期的に呼び出して一発描画する。
 *
 * @summary 言語別ハイライト＋ヘッダー＋コピーアイコン付きコードブロック
 */
export function CodeBlock({ code, language }: CodeBlockProps) {
  const t = useTranslation()
  const [copied, setCopied] = useState(false)
  const [highlighter, setHighlighter] = useState<HighlighterCore | null>(null)
  const copiedResetTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(copiedResetTimerRef.current), [])

  useEffect(() => {
    let cancelled = false
    getHighlighter()
      .then((h) => {
        if (!cancelled) setHighlighter(h)
      })
      .catch(() => {
        // ハイライター生成失敗時は highlighter === null のまま
        // プレーン表示に degrade される。getHighlighter 内でキャッシュを
        // クリアしているため、次回の CodeBlock マウント時に再試行される。
      })
    return () => {
      cancelled = true
    }
  }, [])

  // ロード済みの highlighter から codeToHtml を同期的に実行し、
  // ShikiHighlighter が空ラッパー→非同期ハイライトで生じさせる
  // 「中身が一瞬消える」ちらつきを根本的に除去する。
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
    setCopied(true)
    clearTimeout(copiedResetTimerRef.current)
    copiedResetTimerRef.current = setTimeout(() => setCopied(false), 2000)
  }, [code])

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
