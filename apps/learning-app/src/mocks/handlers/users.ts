import { http, HttpResponse } from 'msw'

import { isLocale, type Locale } from '@/stores/localeStore'

let currentLocale: Locale = 'ja'

/** テスト用: インメモリ state をリセット */
export function resetUserSettingsState() {
  currentLocale = 'ja'
}

export const usersHandlers = [
  http.put('/v1/users/me', () => {
    return new HttpResponse(null, { status: 204 })
  }),

  http.get('/v1/users/me/settings', () => {
    return HttpResponse.json({ display_locale: currentLocale })
  }),

  http.patch('/v1/users/me/settings', async ({ request }) => {
    const url = new URL(request.url)
    const errorMode = url.searchParams.get('error')
    if (errorMode === 'unsupported') {
      return HttpResponse.json({ detail: 'unsupported locale' }, { status: 422 })
    }
    if (errorMode === 'server') {
      return HttpResponse.json({ detail: 'server error' }, { status: 503 })
    }
    if (errorMode === 'network') {
      return HttpResponse.error()
    }
    const body = (await request.json()) as { display_locale?: unknown }
    if (!isLocale(body.display_locale)) {
      return HttpResponse.json({ detail: 'unsupported locale' }, { status: 422 })
    }
    currentLocale = body.display_locale
    return new HttpResponse(null, { status: 204 })
  }),
]
