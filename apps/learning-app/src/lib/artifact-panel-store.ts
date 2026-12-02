import { create } from 'zustand'

export interface ArtifactPanelState {
  /** 開いている教材の ID。開いていなければ null */
  artifactId: string | null
  /** 表示しているチェックポイント。null なら最新 */
  checkpoint: number | null
  openArtifact: (artifactId: string) => void
  selectCheckpoint: (checkpoint: number | null) => void
  close: () => void
}

/** 教材の種類ごとに、本文の横の欄で開いている教材とチェックポイントを覚える store を作る */
export function createArtifactPanelStore() {
  return create<ArtifactPanelState>()((set) => ({
    artifactId: null,
    checkpoint: null,
    openArtifact: (artifactId) => set({ artifactId, checkpoint: null }),
    selectCheckpoint: (checkpoint) => set({ checkpoint }),
    close: () => set({ artifactId: null, checkpoint: null }),
  }))
}
