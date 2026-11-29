import { t } from '@/i18n/messages'
import type { ToolStep } from '../stores/chatStore'

/** 新規 tool kind 追加時は `chat_tool_<name>_{running,completed}` を ja/en に追加する。 */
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
