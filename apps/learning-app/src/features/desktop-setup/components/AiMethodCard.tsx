import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { cn } from '@/lib/utils'

interface AiMethodCardProps {
  id: string
  title: ReactNode
  description: string
  /** いま使っている接続。印を付ける */
  used: boolean
  /** 枠を濃くする（使っている接続か、準備画面で選んだ方法） */
  highlighted: boolean
  children?: ReactNode
}

export function AiMethodCard({
  id,
  title,
  description,
  used,
  highlighted,
  children,
}: Readonly<AiMethodCardProps>) {
  return (
    <Card id={id} className={cn('gap-3 py-4', highlighted && 'border-primary')}>
      <CardHeader className="px-4">
        <div className="flex min-h-5 items-center gap-2 text-sm font-medium">
          {title}
          {used && <Badge variant="secondary">使用中</Badge>}
        </div>
        <CardDescription className="leading-relaxed">{description}</CardDescription>
      </CardHeader>
      {children && (
        <CardContent className="flex flex-col items-start gap-3 px-4">{children}</CardContent>
      )}
    </Card>
  )
}
