import { $desktopApi } from '@/lib/desktop-api'

/** プロジェクトの一覧。読み終わるまでは undefined */
export function useProjects() {
  return $desktopApi.useQuery('get', '/v1/projects').data?.items
}
