import { memo, useMemo } from 'react'
import { ChatFigure } from './chat-figure'
import { parseQuriFigure } from './parse-quri-figure'

/**
 * 回答の quri-figure コードブロックを図にする。
 * 図の形式に合わないとき（ストリーミング中で JSON が閉じていないときを含む）は何も出さず、
 * 回答の本文だけを読めるようにする。
 * ストリーミングでは本文が届くたびに回答全体を描き直すので、同じ図は描き直さない（式の計算が重い）。
 */
function ChatFigureBlock({ code }: { code: string }) {
  const figure = useMemo(() => parseQuriFigure(code), [code])
  return figure ? <ChatFigure figure={figure} /> : null
}

export default memo(ChatFigureBlock)
