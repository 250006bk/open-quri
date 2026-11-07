import { useLocaleStore } from '@/stores/localeStore'

/** openapi-react-query の mock response。queryFn が読む Response も含める。 */
export function mockLocaleApiResponse(data: unknown, status = 200) {
  return {
    data,
    error: undefined,
    response: new Response(null, {
      status,
      headers: { 'Content-Length': data == null ? '0' : '1' },
    }),
  }
}

/** locale 関連テストの開始時に document と locale store を初期化する。 */
export function resetLocaleDirectionTestState(locale = 'ja') {
  useLocaleStore.setState({ locale })
  document.documentElement.lang = ''
  document.documentElement.dir = ''
}

/** openapi-react-query mutation の失敗レスポンスを作る。 */
export function mockLocaleApiErrorResponse(error: unknown, status: number) {
  return { data: undefined, error, response: new Response(null, { status }) }
}
