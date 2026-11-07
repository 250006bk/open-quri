import { useEffect, useState } from 'react'
import { Clock } from 'lucide-react'
import { useTranslation } from '@/i18n/messages'

interface QuizTimerProps {
  startedAt: number
}

function formatElapsed(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000)
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

export default function QuizTimer({ startedAt }: QuizTimerProps) {
  const t = useTranslation()
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      setElapsed(Date.now() - startedAt)
    }, 1000)
    return () => clearInterval(interval)
  }, [startedAt])

  return (
    <div className="flex items-center gap-1.5 text-sm text-secondary-foreground">
      <Clock className="size-4" />
      <span>{t('quiz_timer_elapsed', { time: formatElapsed(elapsed) })}</span>
    </div>
  )
}
