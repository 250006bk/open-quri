import { createContext, createElement, useContext, type ReactElement } from 'react'
import { Outlet } from 'react-router-dom'
import WebShell from '@/shells/web/WebShell'

// ルートの枠。layout はサイドバーなどの画面の配置、fullScreen は全画面のページ（教材・クイズ）の枠
export type Shell = {
  layout: ReactElement
  fullScreen: ReactElement
  /** その場所だけにあるページのルート（Route の要素）。layout の中に出す */
  extraRoute?: ReactElement
}

// エントリポイントが Web 版かデスクトップ版のシェルを渡す（既定は Web 版）
export const ShellContext = createContext<Shell>({
  layout: createElement(WebShell),
  fullScreen: createElement(Outlet),
})

export function useShell(): Shell {
  return useContext(ShellContext)
}
