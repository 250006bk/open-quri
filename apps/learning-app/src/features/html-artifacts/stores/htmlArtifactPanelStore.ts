import { create } from 'zustand'

interface HtmlArtifactPanelState {
  /** 開いている HTML の教材の ID。開いていなければ null */
  artifactId: string | null
  /** 表示しているチェックポイント。null なら最新 */
  checkpoint: number | null
  openArtifact: (artifactId: string) => void
  selectCheckpoint: (checkpoint: number | null) => void
  close: () => void
}

export const useHtmlArtifactPanelStore = create<HtmlArtifactPanelState>()((set) => ({
  artifactId: null,
  checkpoint: null,
  openArtifact: (artifactId) => set({ artifactId, checkpoint: null }),
  selectCheckpoint: (checkpoint) => set({ checkpoint }),
  close: () => set({ artifactId: null, checkpoint: null }),
}))
