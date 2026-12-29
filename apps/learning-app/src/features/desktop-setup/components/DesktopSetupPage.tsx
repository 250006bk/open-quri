import { useState } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { DesktopBridge } from '../bridge'
import { useDesktopSetup, type SetupPageKind } from '../hooks/useDesktopSetup'
import { SettingsPanel } from './SettingsPanel'
import { SetupSteps } from './SetupSteps'

interface DesktopSetupPageProps {
  bridge: DesktopBridge
  /** setup は初回の準備（1 つずつ）、settings は学習の画面に重ねる設定 */
  page: SetupPageKind
}

export function DesktopSetupPage(props: Readonly<DesktopSetupPageProps>) {
  // 状態はメインプロセスが持つので、通信の有無にかかわらず聞き、失敗したら人が「もう一度試す」を押す
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: false, networkMode: 'always', refetchOnWindowFocus: false, gcTime: 0 },
        },
      })
  )
  return (
    <QueryClientProvider client={queryClient}>
      <Page {...props} />
    </QueryClientProvider>
  )
}

function Page({ bridge, page }: Readonly<DesktopSetupPageProps>) {
  const setup = useDesktopSetup(bridge, page)
  return page === 'settings' ? (
    <SettingsPanel bridge={bridge} setup={setup} />
  ) : (
    <SetupSteps setup={setup} />
  )
}
