import { t, type MessageKey } from '@/i18n/messages'
import type { ToolStep } from '../stores/chatStore'
import { artifactToolOf } from './tool-artifact'

type Labels = readonly [running: MessageKey, completed: MessageKey]

const ARTIFACT_TOOL_LABELS = {
  slides: {
    write: ['chat_tool_write_slide_artifact_running', 'chat_tool_write_slide_artifact_completed'],
    edit: ['chat_tool_edit_slide_artifact_running', 'chat_tool_edit_slide_artifact_completed'],
    restore: [
      'chat_tool_restore_slide_artifact_checkpoint_running',
      'chat_tool_restore_slide_artifact_checkpoint_completed',
    ],
  },
  html: {
    write: ['chat_tool_write_html_artifact_running', 'chat_tool_write_html_artifact_completed'],
    edit: ['chat_tool_edit_html_artifact_running', 'chat_tool_edit_html_artifact_completed'],
    restore: [
      'chat_tool_restore_html_artifact_checkpoint_running',
      'chat_tool_restore_html_artifact_checkpoint_completed',
    ],
  },
  markdown: {
    write: [
      'chat_tool_write_markdown_artifact_running',
      'chat_tool_write_markdown_artifact_completed',
    ],
    edit: [
      'chat_tool_edit_markdown_artifact_running',
      'chat_tool_edit_markdown_artifact_completed',
    ],
    restore: [
      'chat_tool_restore_markdown_artifact_checkpoint_running',
      'chat_tool_restore_markdown_artifact_checkpoint_completed',
    ],
  },
} as const satisfies Record<string, Record<string, Labels>>

function labelsOf(toolName: string): Labels {
  if (toolName === 'search_materials') {
    return ['chat_tool_search_materials_running', 'chat_tool_search_materials_completed']
  }
  const tool = artifactToolOf(toolName)
  if (tool) return ARTIFACT_TOOL_LABELS[tool.artifact][tool.kind]
  return ['chat_tool_default_running', 'chat_tool_default_completed']
}

/** 新規 tool kind 追加時は `chat_tool_<name>_{running,completed}` を全言語の辞書に追加する。教材を書くツールは tool-artifact.ts の表に足す */
export function getToolLabel(toolName: string, status: ToolStep['status']): string {
  const [running, completed] = labelsOf(toolName)
  return t(status === 'running' ? running : completed)
}
