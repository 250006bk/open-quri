import { Badge } from '@/components/ui/badge'
import { useTranslation } from '@/i18n/messages'
import type { NotePageChip as NotePageChipState } from '../lib/notePage'

type NotePageChipProps = {
  chip: Exclude<NotePageChipState, { kind: 'none' }>
  onJump: (pageNumber: number) => void
}

/** 付箋の記入時ページ。移動できるときだけボタンにし、範囲外のページは理由を添えた文字で表示する */
export function NotePageChip({ chip, onJump }: Readonly<NotePageChipProps>) {
  const t = useTranslation()
  const page = chip.pageNumber

  if (chip.kind === 'unavailable') {
    return (
      <span className="text-xs text-muted-foreground tabular-nums">
        {t('material_note_page_unavailable', { page })}
      </span>
    )
  }
  if (chip.kind === 'pending') {
    return (
      <Badge variant="outline" className="text-muted-foreground tabular-nums">
        {t('material_note_page', { page })}
      </Badge>
    )
  }
  // 押せる範囲だけを広げ（モバイルで 44px）、バッジの見た目は小さいままにする
  return (
    <button
      type="button"
      aria-label={t('material_note_page_jump_aria', { page })}
      onClick={() => onJump(page)}
      className="tap-target-y group inline-flex items-center outline-none"
    >
      <Badge
        variant="outline"
        className="tabular-nums transition-colors group-hover:bg-secondary group-focus-visible:border-ring group-focus-visible:ring-3 group-focus-visible:ring-ring/50"
      >
        {t('material_note_page', { page })}
      </Badge>
    </button>
  )
}
