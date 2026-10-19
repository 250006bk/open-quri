export { useChatStore, mapServerTraceSteps } from './stores/chatStore'
export { hydrateThreadFromServer, mapServerScope } from './threadHydration'
export { toChatMessageItemFromStore, toChatMessageItemFromServer } from './messageView'
export { toOperationError, toStreamingStatus } from './conversationState'
export type { ChatMessageItem, ChatInstructorQuestionConfig } from './types'
export { useChatStream } from './hooks/useChatStream'
export { useRenameThread } from './hooks/useRenameThread'
export {
  serverMessageToStore,
  serverReferenceToStore,
  serverCitationToStore,
  collectKnownReferenceLabels,
  restoreReferenceLabels,
} from './lib/server-mappers'
export { useMarkInstructorQuestionReadOnOpen } from './hooks/useMarkInstructorQuestionReadOnOpen'
export { useMessageFeedback } from './hooks/useMessageFeedback'
export { useScopeCourseDetail } from './hooks/useScopeCourseDetail'
export {
  mergeInstructorQuestionMarkers,
  useInstructorQuestionFlow,
} from './hooks/useInstructorQuestionFlow'
export { ChatConversation } from './components/ChatConversation'
export type { ChatConversationProps } from './components/ChatConversation'
export { useInstructorQuestionAcceptance } from './hooks/useInstructorQuestionAcceptance'
export type { LectureAcceptanceStatus } from './hooks/useInstructorQuestionAcceptance'
export { StreamingStatus } from './components/streaming-status'
export type { StreamingStatusProps } from './components/streaming-status'
export { ThoughtStepCollapsible } from './components/thought-step-collapsible'
export { ToolStepCollapsible } from './components/tool-step-collapsible'
export { InstructorQuestionPopover } from './components/InstructorQuestionPopover'
export type { InstructorQuestionPopoverProps } from './components/InstructorQuestionPopover'
export { InstructorQuestionCoachmark } from './components/InstructorQuestionCoachmark'
export type { InstructorQuestionCoachmarkProps } from './components/InstructorQuestionCoachmark'
export { useInstructorQuestionCoachmarkStore } from './stores/instructorQuestionCoachmarkStore'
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
