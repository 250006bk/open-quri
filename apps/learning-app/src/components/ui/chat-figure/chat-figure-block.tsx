import { useMemo } from 'react'
import { ChatFigure } from './chat-figure'
import { parseQuriFigure } from './parse-quri-figure'

/**
 * 回答の quri-figure コードブロックを図にする。
 * 図の形式に合わないとき（ストリーミング中で JSON が閉じていないときを含む）は何も出さず、
 * 回答の本文だけを読めるようにする。
 */
export default function ChatFigureBlock({ code }: { code: string }) {
  const figure = useMemo(() => parseQuriFigure(code), [code])
  return figure ? <ChatFigure figure={figure} /> : null
}
