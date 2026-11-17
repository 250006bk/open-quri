import { useLayoutEffect, useRef, useState } from 'react'

/** 測れないとき（テストの jsdom など）に使う、スマホの回答欄に近い幅。 */
export const FALLBACK_WIDTH = 360

/**
 * 図を置く場所の幅を測る。図は viewBox を実際の幅に合わせて描き、
 * 幅の狭い画面で文字が縮んで読めなくなるのを防ぐ。
 */
export function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  const [width, setWidth] = useState(FALLBACK_WIDTH)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const update = () => {
      const measured = Math.round(element.getBoundingClientRect().width)
      if (measured > 0) setWidth(measured)
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, width] as const
}
