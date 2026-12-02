import { t } from '@/i18n/messages'
import type { ToolStep } from '../stores/chatStore'
import { slideToolKind } from './tool-slide-deck'

/** 新規 tool kind 追加時は `chat_tool_<name>_{running,completed}` を ja/en に追加する。スライドの道具は tool-slide-deck.ts の SLIDE_TOOLS に足す */
export function getToolLabel(toolName: string, status: ToolStep['status']): string {
  const running = status === 'running'
  if (toolName === 'search_materials') {
    return running
      ? t('chat_tool_search_materials_running')
      : t('chat_tool_search_materials_completed')
  }
  switch (slideToolKind(toolName)) {
    case 'write':
      return running ? t('chat_tool_write_slides_running') : t('chat_tool_write_slides_completed')
    case 'edit':
      return running ? t('chat_tool_edit_slides_running') : t('chat_tool_edit_slides_completed')
    case 'restore':
      return running
        ? t('chat_tool_restore_slide_checkpoint_running')
        : t('chat_tool_restore_slide_checkpoint_completed')
    default:
      return running ? t('chat_tool_default_running') : t('chat_tool_default_completed')
  }
}
