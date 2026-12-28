import createClient from 'openapi-fetch'
import type { paths } from '@quri/contracts/types'

/** jsdom で URL を組み立てられるよう baseUrl を指定する。fetch は呼ぶたびに globalThis.fetch を参照し、vi.spyOn(globalThis, 'fetch') で差し替えられるようにする。 */
export const testClient = createClient<paths>({
  baseUrl: 'http://localhost',
  fetch: (input, init) => globalThis.fetch(input, init),
})
