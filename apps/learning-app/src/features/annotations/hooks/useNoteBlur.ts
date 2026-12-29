import { useCallback, useEffect, useRef, type FocusEvent } from 'react'
import { isNoteBodyBlank } from '../lib/noteBody'

// 右クリックのメニューが開いたり、要素のドラッグが始まったりすると、mouseup は発生しない
const RELEASE_EVENTS = ['mouseup', 'contextmenu', 'dragend'] as const

/** 欄の blur から、付箋を離れたかどうかを判断して onNoteBlur を呼ぶ。空の付箋は離れると削除されるため、削除してよいときまで呼ぶのを待つ */
export function useNoteBlur(onNoteBlur: (id: string) => void) {
  const mouseDownRef = useRef(false)
  const leavingIdRef = useRef<string | null>(null)

  useEffect(() => {
    const press = (event: MouseEvent) => {
      mouseDownRef.current = event.button === 0
    }
    const release = () => {
      mouseDownRef.current = false
    }
    window.addEventListener('mousedown', press, true)
    RELEASE_EVENTS.forEach((type) => window.addEventListener(type, release, true))
    return () => {
      window.removeEventListener('mousedown', press, true)
      RELEASE_EVENTS.forEach((type) => window.removeEventListener(type, release, true))
    }
  }, [])

  const handleBlur = useCallback(
    (id: string, event: FocusEvent<HTMLTextAreaElement>) => {
      const field = event.currentTarget
      if (!isNoteBodyBlank(field.value)) {
        onNoteBlur(id)
        return
      }
      // 別のタブやアプリへ切り替えたときの blur では、欄が activeElement のまま変わらない。戻れば続きを書けるので、離れたとみなさない
      if (document.activeElement === field) return
      if (!mouseDownRef.current) {
        onNoteBlur(id)
        return
      }
      // ボタンを押している間にカードを消すと、下の付箋の位置がずれてクリックが当たらない。click が処理された後に onNoteBlur を呼ぶ
      leavingIdRef.current = id
      const waiting = new AbortController()
      const leaveAfterClick = () => {
        waiting.abort()
        setTimeout(() => {
          leavingIdRef.current = null
          if (document.activeElement !== field) onNoteBlur(id)
        })
      }
      RELEASE_EVENTS.forEach((type) =>
        window.addEventListener(type, leaveAfterClick, { signal: waiting.signal })
      )
    },
    [onNoteBlur]
  )

  /** 空のまま離れたため、このクリックの後に消える付箋かどうか */
  const isLeaving = useCallback((id: string) => leavingIdRef.current === id, [])

  return { handleBlur, isLeaving }
}
