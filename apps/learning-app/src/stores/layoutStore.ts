import { create } from 'zustand'

interface LayoutState {
  chatOpen: boolean
  setChatOpen: (open: boolean) => void
  toggleChat: () => void
  sidebarOpen: boolean
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
}

const isDesktop = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(min-width: 1024px)').matches

export const useLayoutStore = create<LayoutState>()((set) => ({
  chatOpen: isDesktop(),
  setChatOpen: (open) => set({ chatOpen: open }),
  toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen })),
  sidebarOpen: isDesktop(),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),
}))
