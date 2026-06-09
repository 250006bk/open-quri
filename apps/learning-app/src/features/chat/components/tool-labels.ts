import { t } from '@/i18n/messages'
import type { ToolStep } from '../stores/chatStore'

/**
 * ツール名とステータスに応じた表示ラベルを返す。i18n キー化済み。
 *
 * tool kind ごとに ja/en 両方のキーを `messages/{ja,en}.json` で定義しているため、
 * 新規 tool kind 追加時は `chat_tool_<name>_{running,completed}` を追加する。
 */
export function getToolLabel(toolName: string, status: ToolStep['status']): string {
  switch (toolName) {
    case 'search_materials':
      return status === 'running'
        ? t('chat_tool_search_materials_running')
        : t('chat_tool_search_materials_completed')
    default:
      return status === 'running'
        ? t('chat_tool_default_running')
        : t('chat_tool_default_completed')
  }
}
