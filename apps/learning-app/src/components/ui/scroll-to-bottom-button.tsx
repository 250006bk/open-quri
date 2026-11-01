import { useState, useEffect, useRef, useCallback } from 'react'
import { ChevronDown } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'

interface ScrollToBottomButtonProps {
  scrollContainerRef: React.RefObject<HTMLDivElement | null>
  threshold?: number
}

function ScrollToBottomButton({ scrollContainerRef, threshold = 150 }: ScrollToBottomButtonProps) {
  const t = useTranslation()
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const container = scrollContainerRef.current
    const sentinel = sentinelRef.current
    if (!container || !sentinel) return
    if (typeof IntersectionObserver === 'undefined') return

    const io = new IntersectionObserver(
      ([entry]) => {
        setVisible(!entry.isIntersecting)
      },
      {
        root: container,
        rootMargin: `0px 0px ${threshold}px 0px`,
      }
    )

    io.observe(sentinel)

    return () => {
      io.disconnect()
    }
  }, [scrollContainerRef, threshold])

  const jumpToBottom = useCallback(() => {
    scrollContainerRef.current?.scrollTo({
      top: scrollContainerRef.current.scrollHeight,
      behavior: 'smooth',
    })
  }, [scrollContainerRef])

  return (
    <>
      <div ref={sentinelRef} aria-hidden />
      <div className="sticky bottom-4 z-10 ml-auto w-fit">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={jumpToBottom}
          data-visible={visible}
          aria-label={t('chat_scroll_to_bottom')}
          className={cn(
            'rounded-full border border-border glass hover:bg-secondary',
            'data-[visible=true]:opacity-100 data-[visible=true]:scale-100',
            'data-[visible=false]:pointer-events-none data-[visible=false]:opacity-0 data-[visible=false]:scale-95',
            'transition-all duration-200'
          )}
        >
          <ChevronDown className="size-4" />
        </Button>
      </div>
    </>
  )
}

export { ScrollToBottomButton }
