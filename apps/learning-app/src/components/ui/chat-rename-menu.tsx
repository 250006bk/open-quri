import { MoreHorizontal, Pencil } from 'lucide-react'

import { useTranslation } from '@/i18n/messages'
import { cn } from '@/lib/utils'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

export function ChatRenameMenu({
  onRename,
  ariaLabel,
  className,
}: {
  onRename: () => void
  ariaLabel: string
  className?: string
}) {
  const t = useTranslation()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={ariaLabel}
        className={cn(
          'tap-target shrink-0 rounded-md p-1 text-muted-foreground opacity-100 transition-opacity hover:text-foreground focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100 md:data-[state=open]:opacity-100',
          className
        )}
      >
        <MoreHorizontal className="size-3.5" />
      </DropdownMenuTrigger>
      {/* 編集対象を隠すため、行に被せる配置は採らない */}
      <DropdownMenuContent side="bottom" align="end">
        <DropdownMenuItem onSelect={onRename}>
          <Pencil className="size-3.5" />
          {t('common_rename')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
