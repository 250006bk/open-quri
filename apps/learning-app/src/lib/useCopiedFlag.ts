import { useCallback, useEffect, useState } from 'react'

const COPIED_DURATION_MS = 2000

export function useCopiedFlag(): [copied: boolean, markCopied: () => void] {
  // 真偽値だと表示中の再コピーで effect が走らず 2 秒を数え直せないため、回数で持つ
  const [copyCount, setCopyCount] = useState(0)

  useEffect(() => {
    if (copyCount === 0) return
    const timer = setTimeout(() => setCopyCount(0), COPIED_DURATION_MS)
    return () => clearTimeout(timer)
  }, [copyCount])

  const markCopied = useCallback(() => setCopyCount((count) => count + 1), [])

  return [copyCount > 0, markCopied]
}
