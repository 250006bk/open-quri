import { create } from 'zustand'

interface SlidesPanelState {
  /** 開いているスライドの ID。開いていなければ null */
  deckId: string | null
  /** 表示しているチェックポイント。null なら最新 */
  checkpoint: number | null
  /** 表示しているスライドの番号（0 から）。チャットで「このスライド」を伝えるときにも使う */
  slideIndex: number
  openDeck: (deckId: string) => void
  selectCheckpoint: (checkpoint: number | null) => void
  setSlideIndex: (index: number) => void
  close: () => void
}

export const useSlidesPanelStore = create<SlidesPanelState>()((set) => ({
  deckId: null,
  checkpoint: null,
  slideIndex: 0,
  openDeck: (deckId) => set({ deckId, checkpoint: null, slideIndex: 0 }),
  selectCheckpoint: (checkpoint) => set({ checkpoint }),
  setSlideIndex: (slideIndex) => set({ slideIndex }),
  close: () => set({ deckId: null, checkpoint: null, slideIndex: 0 }),
}))
