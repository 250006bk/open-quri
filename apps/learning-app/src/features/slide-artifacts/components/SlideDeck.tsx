import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'
import { renderSlides, SLIDE_HEIGHT, SLIDE_WIDTH } from '../render-slides'
import { SlideFrame } from './SlideFrame'

type SlideDeckProps = {
  /** Marp の原稿 */
  markdown: string
  /** 表示するスライドの番号（0 から） */
  slideIndex: number
  onSlideIndexChange: (index: number) => void
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    setWidth(element.clientWidth)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}

/** Marp の原稿のスライドを 1 枚ずつ、置き場所の幅に合わせて拡大・縮小して表示する */
export function SlideDeck({ markdown, slideIndex, onSlideIndexChange }: Readonly<SlideDeckProps>) {
  const t = useTranslation()
  const deck = useMemo(() => renderSlides(markdown), [markdown])
  const [frameRef, width] = useWidth<HTMLDivElement>()
  const total = deck.slides.length
  const index = Math.min(Math.max(slideIndex, 0), Math.max(total - 1, 0))
  const slide = deck.slides[index]
  const scale = width / SLIDE_WIDTH

  return (
    <div className="flex flex-col gap-2">
      <style>{deck.css}</style>
      {/* スライドは左上を基準に縮小するので、右から左の言語の画面でも左に寄せて置く */}
      <div
        ref={frameRef}
        dir="ltr"
        className="relative w-full overflow-hidden rounded-md border border-border bg-white"
        style={{ aspectRatio: `${SLIDE_WIDTH} / ${SLIDE_HEIGHT}` }}
      >
        {slide && (
          <div
            style={{
              width: SLIDE_WIDTH,
              height: SLIDE_HEIGHT,
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
          >
            <SlideFrame key={index} slide={slide} />
          </div>
        )}
      </div>
      <div className="flex items-center justify-center gap-3 text-sm text-muted-foreground">
        <button
          type="button"
          className="rounded-md p-1.5 hover:text-foreground disabled:opacity-40"
          aria-label={t('slides_previous')}
          disabled={index === 0}
          onClick={() => onSlideIndexChange(index - 1)}
        >
          <ChevronLeft className="size-4 rtl:-scale-x-100" />
        </button>
        <span dir="ltr">{`${index + 1} / ${total}`}</span>
        <button
          type="button"
          className="rounded-md p-1.5 hover:text-foreground disabled:opacity-40"
          aria-label={t('slides_next')}
          disabled={index >= total - 1}
          onClick={() => onSlideIndexChange(index + 1)}
        >
          <ChevronRight className="size-4 rtl:-scale-x-100" />
        </button>
      </div>
    </div>
  )
}
