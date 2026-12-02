import { create } from 'zustand'

interface SlideArtifactPanelState {
  /** 開いているスライドの ID。開いていなければ null */
  artifactId: string | null
  /** 表示しているチェックポイント。null なら最新 */
  checkpoint: number | null
  /** 表示しているスライドの番号（0 から）。チャットで「このスライド」を伝えるときにも使う */
  slideIndex: number
  openArtifact: (artifactId: string) => void
  selectCheckpoint: (checkpoint: number | null) => void
  setSlideIndex: (index: number) => void
  close: () => void
}

export const useSlideArtifactPanelStore = create<SlideArtifactPanelState>()((set) => ({
  artifactId: null,
  checkpoint: null,
  slideIndex: 0,
  openArtifact: (artifactId) => set({ artifactId, checkpoint: null, slideIndex: 0 }),
  selectCheckpoint: (checkpoint) => set({ checkpoint }),
  setSlideIndex: (slideIndex) => set({ slideIndex }),
  close: () => set({ artifactId: null, checkpoint: null, slideIndex: 0 }),
}))
