import { createContext, createElement, useContext, type ReactElement } from 'react'
import WebShell from '@/shells/web/WebShell'

// ルートの枠（サイドバーなどの窓の配置）。エントリポイントが Web 版かデスクトップ版のシェルを渡す
export const ShellContext = createContext<ReactElement>(createElement(WebShell))

export function useShell(): ReactElement {
  return useContext(ShellContext)
}
