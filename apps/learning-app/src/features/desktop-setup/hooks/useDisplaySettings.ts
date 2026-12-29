import { useState } from 'react'
import { flushSync } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import type { DesktopBridge, DisplayChange, DisplaySettings } from '../bridge'

/** 言語と外観。値は学習の画面が持つので、変えたあとも、返ってきた値を見せる */
export function useDisplaySettings(
  bridge: DesktopBridge,
  report: { clearError: () => void; reportError: (error: unknown) => void }
) {
  const [changing, setChanging] = useState<DisplayChange | null>(null)
  const [changed, setChanged] = useState<DisplaySettings | null>(null)
  const { data } = useQuery({
    queryKey: ['desktop-display-settings'],
    queryFn: () =>
      bridge.displaySettings().catch((error) => {
        report.reportError(error)
        throw error
      }),
  })
  const settings = changed ?? data

  const change = async (next: DisplayChange) => {
    setChanging(next)
    report.clearError()
    const result = await bridge.changeDisplay(next).catch((error) => {
      report.reportError(error)
      return null
    })
    // 呼び出し側が、終わったらすぐにフォーカスを戻せるように、ここで画面に反映する
    flushSync(() => {
      if (result) setChanged(result)
      setChanging(null)
    })
  }

  return { settings: settings && { ...settings, ...changing }, saving: changing !== null, change }
}
