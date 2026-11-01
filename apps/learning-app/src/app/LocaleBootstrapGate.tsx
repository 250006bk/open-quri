import type { ReactNode } from 'react'

import { useLocaleBootstrap } from '@/features/settings'

/** 初回 locale の解決後にだけ全 route を mount する。 */
export function LocaleBootstrapGate({ children }: { children: ReactNode }) {
  return useLocaleBootstrap() ? children : null
}
