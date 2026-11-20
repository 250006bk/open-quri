import { memo, useMemo } from 'react'
import { ChatFigure } from './chat-figure'
import { parseQuriFigure } from './parse-quri-figure'

/** 回答の quri-figure コードブロックを図にする。形式に合わない間（ストリーミング中を含む）は何も出さない。 */
function ChatFigureBlock({ code }: { code: string }) {
  const figure = useMemo(() => parseQuriFigure(code), [code])
  return figure ? <ChatFigure figure={figure} /> : null
}

// ストリーミング中は本文が届くたびに回答全体を描き直すので、同じ図の式を計算し直さない
export default memo(ChatFigureBlock)
