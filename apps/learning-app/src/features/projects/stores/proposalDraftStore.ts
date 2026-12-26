import { create } from 'zustand'

/** 学ぶ人が書き換えている途中の、提案の内容 */
export interface ProposalDraft {
  title: string
  goal: string
  description: string
}

interface ProposalDraftState {
  /** 提案の ID ごとの書きかけ。カードは会話を読み直すたびに作り直されるので、カードの外に持つ */
  drafts: Readonly<Record<string, ProposalDraft>>
  setDraft: (proposalId: string, draft: ProposalDraft) => void
}

export const useProposalDraftStore = create<ProposalDraftState>()((set) => ({
  drafts: {},
  setDraft: (proposalId, draft) =>
    set((state) => ({ drafts: { ...state.drafts, [proposalId]: draft } })),
}))
