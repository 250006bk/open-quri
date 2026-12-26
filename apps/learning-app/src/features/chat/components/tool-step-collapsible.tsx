import { useState } from 'react'
import {
  AppWindow,
  Check,
  ChevronRight,
  FileText,
  FolderOpen,
  Loader2,
  Minus,
  Presentation,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useTranslation } from '@/i18n/messages'
import { usePlatform, type Platform } from '@/lib/platform'
import type { ToolStep } from '../stores/chatStore'
import { getToolLabel } from './tool-labels'
import { ARTIFACTS, artifactToolOf, writtenArtifactOf } from './tool-artifact'
import { projectProposalIdOf, projectToolOf, savedProjectIdOf } from './tool-project'
import { toolResultOf } from './tool-result'

const OPEN_PROJECT_BUTTON = { icon: FolderOpen, label: 'chat_tool_open_project' } as const

const OPEN_BUTTONS = {
  slides: { icon: Presentation, label: 'chat_tool_open_slide_artifact' },
  html: { icon: AppWindow, label: 'chat_tool_open_html_artifact' },
  markdown: { icon: FileText, label: 'chat_tool_open_markdown_artifact' },
} as const

/** 書くツールが、変更せずに終わったか。引数の誤りで受け付けなかった呼び出しは、結果が status のないエラーの文で届くので、saved でないことで決める */
function toolRefused(step: ToolStep): boolean {
  const writes = artifactToolOf(step.toolName) !== null || projectToolOf(step.toolName) === 'update'
  return writes && step.status === 'completed' && toolResultOf(step)?.status !== 'saved'
}

/** ツールが書いたものを開くボタン。書いていないときや、開く場所がない（デスクトップ版でない）ときは null */
function openButtonOf(step: ToolStep, platform: Platform) {
  const written = writtenArtifactOf(step)
  if (written) {
    const open = platform[ARTIFACTS[written.artifact].open]
    return open ? { ...OPEN_BUTTONS[written.artifact], onClick: () => open(written.id) } : null
  }
  const projectId = savedProjectIdOf(step)
  const { openProject } = platform
  return projectId !== null && openProject
    ? { ...OPEN_PROJECT_BUTTON, onClick: () => openProject(projectId) }
    : null
}

export type ToolStepCollapsibleProps = {
  step: ToolStep
}

/** 終わった提案は、返事のできるカードで出す。カードのない場所と、そのほかのツールは、したことを 1 行で出す */
export function ToolStepCollapsible({ step }: Readonly<ToolStepCollapsibleProps>) {
  const { ProjectProposal } = usePlatform()
  const proposalId = projectProposalIdOf(step)
  return proposalId !== null && ProjectProposal ? (
    <ProjectProposal proposalId={proposalId} />
  ) : (
    <ToolStepRow step={step} />
  )
}

function ToolStepRow({ step }: Readonly<ToolStepCollapsibleProps>) {
  const t = useTranslation()
  const [expanded, setExpanded] = useState(false)
  // 断ったときに「直しました」と出すと、変わっていないものを変わったと読ませてしまう
  const refused = toolRefused(step)
  const label = refused ? t('chat_tool_refused') : getToolLabel(step.toolName, step.status)
  const canExpand = step.status !== 'running'
  const openButton = openButtonOf(step, usePlatform())

  return (
    <div className="rounded-lg border border-border">
      <div className="flex items-center">
        <button
          onClick={() => canExpand && setExpanded(!expanded)}
          disabled={!canExpand}
          className={cn(
            'flex min-w-0 flex-1 items-center gap-2 px-3 py-2 text-left text-sm',
            canExpand && 'cursor-pointer hover:bg-muted/50',
            !canExpand && 'cursor-default'
          )}
        >
          {step.status === 'running' && (
            <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
          )}
          {step.status === 'completed' &&
            (refused ? (
              <Minus className="size-4 shrink-0 text-muted-foreground" />
            ) : (
              <Check className="size-4 shrink-0 text-emerald-500" />
            ))}
          <span className="flex-1 text-muted-foreground">{label}</span>
          {canExpand && (
            <ChevronRight
              className={cn(
                'size-3.5 shrink-0 text-muted-foreground transition-transform',
                expanded && 'rotate-90'
              )}
            />
          )}
        </button>
        {openButton && (
          <button
            type="button"
            onClick={openButton.onClick}
            className="mr-2 flex shrink-0 items-center gap-1 rounded-md border border-border px-2 py-1 text-xs text-foreground transition-colors hover:bg-muted"
          >
            <openButton.icon className="size-3.5" />
            {t(openButton.label)}
          </button>
        )}
      </div>
      {expanded && canExpand && (
        <div className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          {step.input && (
            <div className="mb-2">
              <div className="mb-1 font-medium text-foreground/70">
                {t('chat_tool_step_input_heading')}
              </div>
              <pre className="overflow-x-auto rounded bg-muted/50 p-2">
                {JSON.stringify(step.input, null, 2)}
              </pre>
            </div>
          )}
          {step.output && (
            <div>
              <div className="mb-1 font-medium text-foreground/70">
                {t('chat_tool_step_output_heading')}
              </div>
              <pre className="max-h-40 overflow-auto rounded bg-muted/50 p-2">
                {JSON.stringify(step.output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
