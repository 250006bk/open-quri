import { cn } from '@/lib/utils'

type PageCountProps = Readonly<{
  currentPage: number
  totalPages: number
  className?: string
}>

/** ページ番号をLTRの一まとまりで表示し、RTL画面でも数字と区切りの順序を保つ。 */
export function PageCount({ currentPage, totalPages, className }: PageCountProps) {
  return (
    <span className={cn('text-xs tabular-nums text-secondary-foreground', className)}>
      <bdi dir="ltr">
        {currentPage} / {totalPages}
      </bdi>
    </span>
  )
}
