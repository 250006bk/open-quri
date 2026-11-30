import { useLayoutEffect, useRef, useState } from 'react'
import type { QuriFigure } from '@quri/contracts/figure'
import { ChatFigure } from '@/components/ui/chat-figure/chat-figure'

// 図はチャットの回答欄に近い幅で描いてから、スライドの本文の幅に拡大する（図の中の文字を本文に釣り合う大きさにするため）
const FIGURE_WIDTH = 680
// 縦横の比が決まった図（関数のグラフなど）は横幅いっぱいだと縦が長すぎるので、この高さに収まるよう縮めて中央に置く
const MAX_FIGURE_HEIGHT = 400

/** スライドの中の図の置き場所に、拡大した図を描く。置き場所の幅と図の高さは、スライド全体の拡大率に左右されない offset の値で測る */
export function SlideFigure({ figure, slot }: Readonly<{ figure: QuriFigure; slot: HTMLElement }>) {
  const innerRef = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState({ scale: 1, height: 0, offset: 0 })

  useLayoutEffect(() => {
    const inner = innerRef.current
    if (!inner || typeof ResizeObserver === 'undefined') return
    const update = () => {
      const slotWidth = slot.offsetWidth
      const innerHeight = inner.offsetHeight
      if (slotWidth === 0 || innerHeight === 0) return
      const scale = Math.min(slotWidth / FIGURE_WIDTH, MAX_FIGURE_HEIGHT / innerHeight)
      setLayout({
        scale,
        height: Math.ceil(innerHeight * scale),
        offset: Math.max(0, (slotWidth - FIGURE_WIDTH * scale) / 2),
      })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(inner)
    observer.observe(slot)
    return () => observer.disconnect()
  }, [slot])

  return (
    <div style={{ height: layout.height || undefined }}>
      <div
        ref={innerRef}
        style={{
          width: FIGURE_WIDTH,
          transform: `scale(${layout.scale})`,
          transformOrigin: 'top left',
          marginInlineStart: layout.offset,
        }}
      >
        <ChatFigure figure={figure} width={FIGURE_WIDTH - 30} />
      </div>
    </div>
  )
}
