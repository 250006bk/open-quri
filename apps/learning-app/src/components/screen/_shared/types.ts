import type { ReactNode } from 'react'

export type ChatHistoryItem = {
  id: string
  title: string
}

export type ContentPreview = {
  title: string
  description?: string
  preview?: ReactNode
  openAction?: 'fullscreen'
  /** フッターを完全にカスタムする場合 */
  actions?: ReactNode
}
