import type { ReactNode } from 'react'
import { Loader2 } from 'lucide-react'

import { useLocaleBootstrap } from '@/features/settings'

/** 初回 locale の解決後にだけ全 route を mount する。 */
export function LocaleBootstrapGate({ children }: { children: ReactNode }) {
  if (!useLocaleBootstrap()) {
    return (
      <div role="status" className="flex min-h-dvh items-center justify-center bg-background">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  return <>{children}</>
}
