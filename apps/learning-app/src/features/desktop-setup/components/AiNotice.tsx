import type { AiStatus } from '../bridge'
import type { DesktopSetup } from '../hooks/useDesktopSetup'
import { ActionButton } from './ActionButton'

interface AiNoticeProps {
  setup: DesktopSetup
  ai: AiStatus
  text: string
}

export function AiNotice({ setup, ai, text }: Readonly<AiNoticeProps>) {
  return (
    <>
      {text && (
        <output
          id="ai-status"
          className="block rounded-xl bg-muted px-4 py-3 text-sm leading-relaxed"
        >
          {text}
        </output>
      )}
      {ai.leftover && (
        <ActionButton
          id="ai-delete-leftover"
          variant="outline"
          className="self-start"
          onAction={setup.deleteAiLeftover}
        >
          前の接続の情報を消す
        </ActionButton>
      )}
    </>
  )
}
