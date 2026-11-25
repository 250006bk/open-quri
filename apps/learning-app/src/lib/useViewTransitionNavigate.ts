import { useNavigate, type To, type NavigateOptions } from 'react-router-dom'
import { useCallback } from 'react'
import { flushSync } from 'react-dom'

/** navigate(to, options?) と navigate(delta) の両方を受け付ける型 */
export type ViewTransitionNavigate = {
  (to: To, options?: NavigateOptions): void
  (delta: number): void
}

export function useViewTransitionNavigate(): ViewTransitionNavigate {
  const navigate = useNavigate()

  return useCallback(
    (to: To | number, options?: NavigateOptions) => {
      if (!document.startViewTransition) {
        if (typeof to === 'number') {
          navigate(to)
        } else {
          navigate(to, options)
        }
        return
      }
      document.startViewTransition(() => {
        flushSync(() => {
          if (typeof to === 'number') {
            navigate(to)
          } else {
            navigate(to, options)
          }
        })
      })
    },
    [navigate]
  ) as ViewTransitionNavigate
}
