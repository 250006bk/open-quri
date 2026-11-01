import { useLayoutEffect, useRef, useState } from 'react'

import { useApi } from '@/lib/api-context'
import { applyLocale, isLocale } from '@/lib/i18n'

/**
 * 初回の DB 言語設定が解決するまで共通ルートの mount を待つ。
 *
 * `useQuery` で `/v1/users/me/settings` を取得し、応答が得られたら
 * 成功時は DB 値を store に反映し、取得失敗や不正値では en/ltr で起動する。
 * 初回解決後の再取得は表示言語を上書きしない。
 *
 * `useQuery` を使い、失敗も初回解決として扱って en/ltr の画面を起動する。
 *
 * layout effect で store を更新してから gate を解除するため、初回 paint に旧言語の UI を出さない。
 */
export function useLocaleBootstrap(): boolean {
  const $api = useApi()
  const { data, isFetched } = $api.useQuery('get', '/v1/users/me/settings', {}, { retry: false })
  const [ready, setReady] = useState(false)
  const initialized = useRef(false)

  useLayoutEffect(() => {
    if (!isFetched || initialized.current) return
    initialized.current = true
    applyLocale(data && isLocale(data.display_locale) ? data.display_locale : 'en')
    setReady(true)
  }, [data, isFetched])

  return ready
}
