import createClient from 'openapi-fetch'
import createQueryClient from 'openapi-react-query'
import type { paths } from '@quri/contracts/desktop-types'
import { errorStatusMiddleware } from './api'

/** デスクトップ版の手元のバックエンドだけが実装する API（契約は packages/contracts/openapi/desktop.yaml）。手元で動くので認証を付けない */
export const desktopClient = createClient<paths>({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
})
desktopClient.use(errorStatusMiddleware)

export const $desktopApi = createQueryClient(desktopClient)
