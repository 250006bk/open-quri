import type { ToolStep, TraceStepItem } from '../stores/chatStore'
import { toolResultOf } from './tool-result'

type ProjectToolKind = 'propose' | 'update'

/** デスクトップ版の手元のバックエンドが持つ、プロジェクトを提案する・変えるツール。結果は JSON の文字列で、status が proposed なら提案の ID を、saved ならプロジェクトの ID を、refused なら断った理由を持つ */
const PROJECT_TOOLS: Readonly<Record<string, ProjectToolKind>> = {
  propose_project: 'propose',
  update_project: 'update',
}

export function projectToolOf(toolName: string): ProjectToolKind | null {
  return Object.hasOwn(PROJECT_TOOLS, toolName) ? PROJECT_TOOLS[toolName] : null
}

/** プロジェクトのツールが変えたプロジェクトの ID。書いている途中や、変更しなかったとき（status が saved でない）は null */
export function savedProjectIdOf(step: ToolStep): string | null {
  const result = toolResultOf(step)
  if (projectToolOf(step.toolName) === null || result?.status !== 'saved') return null
  return typeof result.project_id === 'string' ? result.project_id : null
}

/** AI が出したプロジェクトの提案の ID。提案している途中や、提案しなかったときは null */
export function projectProposalIdOf(step: ToolStep): string | null {
  const result = toolResultOf(step)
  if (projectToolOf(step.toolName) !== 'propose' || result?.status !== 'proposed') return null
  return typeof result.proposal_id === 'string' ? result.proposal_id : null
}

/** 出ていない提案か。断られることもあり、出すまでは学ぶ人に関わりがないので、画面に出さない */
function isWithheldProposal(step: TraceStepItem | ToolStep): boolean {
  return (
    'toolName' in step &&
    projectToolOf(step.toolName) === 'propose' &&
    projectProposalIdOf(step) === null
  )
}

/** update_project が変えようとした項目。渡さないか null の項目は変わらない */
function changedFieldsOf(step: ToolStep): string[] {
  return ['title', 'goal', 'description'].filter((field) => step.input?.[field] != null)
}

/** 断られた変更のうち、その後の呼び出しで、変えようとした項目をすべて保存できたものか。項目が分からなければ、変わらなかったことを隠さない */
function isRetriedChange(
  step: TraceStepItem | ToolStep,
  later: readonly (TraceStepItem | ToolStep)[]
): boolean {
  if (!('toolName' in step) || projectToolOf(step.toolName) !== 'update') return false
  if (step.status !== 'completed' || savedProjectIdOf(step) !== null) return false
  const saved = new Set(
    later.flatMap((next) =>
      'toolName' in next && savedProjectIdOf(next) !== null ? changedFieldsOf(next) : []
    )
  )
  const fields = changedFieldsOf(step)
  return fields.length > 0 && fields.every((field) => saved.has(field))
}

/** 画面に出すステップ。出ていない提案と、やり直して保存できた変更の、断られたほうの呼び出しを除く。残すと、保存できたのに失敗したように読めるため */
export function shownSteps<T extends TraceStepItem | ToolStep>(steps: readonly T[]): T[] {
  return steps.filter(
    (step, i) => !isWithheldProposal(step) && !isRetriedChange(step, steps.slice(i + 1))
  )
}
