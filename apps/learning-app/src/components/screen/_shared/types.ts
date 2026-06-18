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
  /** デフォルトフッターを保ったまま「全画面で見る」の左に足す副アクション（例: Colab 導線） */
  secondaryAction?: ReactNode
}
