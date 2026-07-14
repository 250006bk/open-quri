export { useChatStore, mapServerTraceSteps } from './stores/chatStore'
export { useChatStream } from './hooks/useChatStream'
export { useMarkInstructorQuestionReadOnOpen } from './hooks/useMarkInstructorQuestionReadOnOpen'
export { useInstructorQuestionAcceptance } from './hooks/useInstructorQuestionAcceptance'
export type { LectureAcceptanceStatus } from './hooks/useInstructorQuestionAcceptance'
export { StreamingStatus } from './components/streaming-status'
export type { StreamingStatusProps } from './components/streaming-status'
export { ThoughtStepCollapsible } from './components/thought-step-collapsible'
export { ToolStepCollapsible } from './components/tool-step-collapsible'
export { InstructorQuestionPopover } from './components/InstructorQuestionPopover'
export type { InstructorQuestionPopoverProps } from './components/InstructorQuestionPopover'
export { InstructorQuestionDetailPanel } from './components/InstructorQuestionDetailPanel'
export type { InstructorQuestionDetailItem } from './components/InstructorQuestionDetailPanel'
export type {
  ChatMessage,
  InstructorQuestionEntry,
  ToolStep,
  ToolStepStatus,
  StreamingPhase,
  StreamingState,
  TraceStepItem,
  ThoughtStep,
  ToolCallStep,
} from './stores/chatStore'
