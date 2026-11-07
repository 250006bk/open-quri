import { cn } from '@/lib/utils'

type PageCountProps = Readonly<{
  currentPage: number
  totalPages: number
  className?: string
}>

/** ページ番号を画面の書字方向から切り離し、常に LTR で表示する。 */
export function PageCount({ currentPage, totalPages, className }: PageCountProps) {
  return (
    <span className={cn('text-xs tabular-nums text-secondary-foreground', className)}>
      <bdi dir="ltr">
        {currentPage} / {totalPages}
      </bdi>
    </span>
  )
}
