import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { RenderedSlide } from '../render-slides'
import { SlideFigure } from './SlideFigure'

/** 1 枚のスライドを描き、図の置き場所に図を描く */
export function SlideFrame({ slide }: Readonly<{ slide: RenderedSlide }>) {
  const ref = useRef<HTMLDivElement>(null)
  const [slots, setSlots] = useState<HTMLElement[]>([])
  // HTML は自分で差し込む。React に任せると描き直しのたびに図の置き場所の要素が作り直され、図が消える
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    element.innerHTML = slide.html
    setSlots([...element.querySelectorAll<HTMLElement>('[data-quri-figure]')])
  }, [slide])
  return (
    <>
      <div ref={ref} className="marpit" />
      {slots.map((slot) => {
        const figure = slide.figures[Number(slot.dataset.quriFigure)]
        return figure ? createPortal(<SlideFigure figure={figure} slot={slot} />, slot) : null
      })}
    </>
  )
}
