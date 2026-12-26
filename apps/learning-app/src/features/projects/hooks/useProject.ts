import { $desktopApi } from '@/lib/desktop-api'

/** プロジェクトの内容と会話。会話はほかの画面で増え、題名も変わるので、画面を開くたびに読み直す */
export function useProject(projectId: string) {
  return $desktopApi.useSuspenseQuery(
    'get',
    '/v1/projects/{project_id}',
    { params: { path: { project_id: projectId } } },
    { refetchOnMount: 'always' }
  ).data
}
