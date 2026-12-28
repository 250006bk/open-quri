import { useState, type ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

type ActionButtonProps = Omit<ComponentProps<typeof Button>, 'onClick' | 'disabled' | 'type'> & {
  onAction: () => Promise<unknown>
}

/** 押した操作が終わるまで、もう一度押せないボタン */
export function ActionButton({ onAction, ...props }: Readonly<ActionButtonProps>) {
  const [busy, setBusy] = useState(false)
  const handleClick = () => {
    setBusy(true)
    void onAction().finally(() => setBusy(false))
  }
  return <Button type="button" disabled={busy} onClick={handleClick} {...props} />
}
