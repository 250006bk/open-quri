import { useLayoutEffect, useRef, useState } from 'react'

import { useApi } from '@/lib/api-context'
import { applyLocale, isLocale } from '@/lib/i18n'

/** 初回の DB 言語設定を store に反映するまで共通ルートの mount を待ち、初回 paint に旧言語の UI を出さない */
export function useLocaleBootstrap(): boolean {
  const $api = useApi()
  const { data, isFetched } = $api.useQuery('get', '/v1/users/me/settings', {}, { retry: false })
  const [ready, setReady] = useState(false)
  const initialized = useRef(false)

  useLayoutEffect(() => {
    if (!isFetched || initialized.current) return
    if (data) initialized.current = true
    applyLocale(data && isLocale(data.display_locale) ? data.display_locale : 'en')
    setReady(true)
  }, [data, isFetched])

  return ready
}
