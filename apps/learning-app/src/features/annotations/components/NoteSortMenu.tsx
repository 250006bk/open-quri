import { ChevronDown } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useTranslation, type MessageKey } from '@/i18n/messages'
import type { NoteSortOrder } from '../types'

const LABEL_KEYS: Record<NoteSortOrder, MessageKey> = {
  newest: 'material_annotations_sort_newest',
  page: 'material_annotations_sort_page',
}

const ORDERS: NoteSortOrder[] = ['newest', 'page']

type NoteSortMenuProps = {
  value: NoteSortOrder
  onChange: (value: NoteSortOrder) => void
}

/** メモの一覧の並び順（新着順／ページ順）を選ぶプルダウン */
export function NoteSortMenu({ value, onChange }: Readonly<NoteSortMenuProps>) {
  const t = useTranslation()
  const label = t(LABEL_KEYS[value])
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t('material_annotations_sort_aria', { order: label })}
          className="tap-target-y inline-flex items-center gap-1.5 rounded-full border border-border glass py-2 ps-3 pe-2 text-xs text-secondary-foreground transition-colors hover:text-foreground"
        >
          {label}
          <ChevronDown aria-hidden className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup
          value={value}
          onValueChange={(next) => {
            const order = ORDERS.find((candidate) => candidate === next)
            if (order) onChange(order)
          }}
        >
          {ORDERS.map((order) => (
            <DropdownMenuRadioItem key={order} value={order} className="text-xs">
              {t(LABEL_KEYS[order])}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
