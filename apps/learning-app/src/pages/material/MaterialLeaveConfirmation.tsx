import { type ReactNode, useRef, useState } from 'react'
import { LeaveNotesDialog } from '@/features/annotations'
import { useTranslation } from '@/i18n/messages'
import { useViewTransitionNavigate } from '@/lib/useViewTransitionNavigate'

type MaterialLeaveConfirmationProps = {
  prepareToLeave: () => Promise<boolean>
  allowLeave: () => void
  children: (onClose: () => Promise<void>, closePendingMessage: string | undefined) => ReactNode
}

function MaterialLeaveContent({
  children,
  onClose,
  pendingMessage,
}: Pick<MaterialLeaveConfirmationProps, 'children'> & {
  onClose: () => Promise<void>
  pendingMessage: string | undefined
}) {
  return children(onClose, pendingMessage)
}

export function MaterialLeaveConfirmation({
  prepareToLeave,
  allowLeave,
  children,
}: Readonly<MaterialLeaveConfirmationProps>) {
  const t = useTranslation()
  const navigate = useViewTransitionNavigate()
  const [state, setState] = useState<'idle' | 'saving' | 'confirm'>('idle')
  const savingRef = useRef(false)

  const onClose = async () => {
    if (savingRef.current || state === 'confirm') return
    savingRef.current = true
    setState('saving')
    const canLeave = await prepareToLeave()
    savingRef.current = false
    setState(canLeave ? 'idle' : 'confirm')
    if (canLeave) navigate(-1)
  }

  return (
    <>
      <MaterialLeaveContent
        onClose={onClose}
        pendingMessage={state === 'saving' ? t('material_close_saving_annotations') : undefined}
      >
        {children}
      </MaterialLeaveContent>
      <LeaveNotesDialog
        open={state === 'confirm'}
        onStay={() => setState('idle')}
        onLeave={() => {
          setState('idle')
          allowLeave()
          navigate(-1)
        }}
      />
    </>
  )
}
