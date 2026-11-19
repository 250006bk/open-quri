import { useCallback, useEffect, useState } from 'react'

const COPIED_DURATION_MS = 2000

/**
 * コピーボタンの「コピーしました」表示を、最後にコピーしてから 2 秒間だけ立てる。
 *
 * 表示を戻すタイマーはコピーのたびに状態が変わることをきっかけに張り、
 * effect のクリーンアップで解除する。これにより、続けてコピーすると前のタイマーが
 * 解除されて 2 秒を数え直し、表示中にコンポーネントが消えてもタイマーが残らない。
 * コピーの回数を状態に持つのは、表示中に再度コピーしたときも effect を
 * 走らせ直すため（真偽値だと true → true で変化せず数え直せない）。
 *
 * @returns `[copied, markCopied]`。`markCopied` はコピーしたときに呼ぶ。
 */
export function useCopiedFlag(): [copied: boolean, markCopied: () => void] {
  const [copyCount, setCopyCount] = useState(0)

  useEffect(() => {
    if (copyCount === 0) return
    const timer = setTimeout(() => setCopyCount(0), COPIED_DURATION_MS)
    return () => clearTimeout(timer)
  }, [copyCount])

  const markCopied = useCallback(() => setCopyCount((count) => count + 1), [])

  return [copyCount > 0, markCopied]
}
