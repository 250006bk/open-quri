import { create } from 'zustand'
import type { Material } from '../types'

interface MaterialState {
  activeMaterial: Material | null
  currentPage: number
  setActiveMaterial: (material: Material | null) => void
  setCurrentPage: (page: number) => void
}

export const useMaterialStore = create<MaterialState>()((set) => ({
  activeMaterial: null,
  currentPage: 1,

  setActiveMaterial: (material: Material | null) => {
    set({ activeMaterial: material })
  },

  setCurrentPage: (page: number) => {
    if (page < 1) {
      set({ currentPage: 1 })
    } else {
      set({ currentPage: page })
    }
  },
}))
