import { useLayoutEffect, type ReactNode } from 'react'
import { Provider as DirectionProvider } from '@radix-ui/react-direction'

import { useUiLocale } from '@/stores/localeStore'
import { getLocaleDirection } from '@/stores/localeStore'

/** 表示辞書の locale、HTML 属性、Radix primitive の文字方向を同期する。 */
export function LocaleProvider({ children }: { children: ReactNode }) {
  const locale = useUiLocale()
  const direction = getLocaleDirection(locale)

  useLayoutEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = direction
  }, [locale, direction])

  return <DirectionProvider dir={direction}>{children}</DirectionProvider>
}
