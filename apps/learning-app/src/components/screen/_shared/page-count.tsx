import { cn } from '@/lib/utils'

type PageCountProps = Readonly<{
  currentPage: number
  totalPages: number
  className?: string
}>

export function PageCount({ currentPage, totalPages, className }: PageCountProps) {
  return (
    <span className={cn('text-xs tabular-nums text-secondary-foreground', className)}>
      <bdi dir="ltr">
        {currentPage} / {totalPages}
      </bdi>
    </span>
  )
}
