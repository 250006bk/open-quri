import { describe, it, expect, beforeEach } from 'vitest'
import { useMaterialStore } from './materialStore'

describe('Material Store', () => {
  beforeEach(() => {
    // Reset store state before each test
    useMaterialStore.setState({
      activeMaterial: null,
      currentPage: 1,
    })
  })

  describe('setActiveMaterial', () => {
    it('should set active material', () => {
      const store = useMaterialStore.getState()
      const testMaterial = {
        id: 'lecture-1-slides',
        title: 'Lecture 1 Slides',
        document_type: 'file' as const,
        content_url: 'https://example.com/lecture-1-slides.pdf',
      }

      store.setActiveMaterial(testMaterial)

      expect(useMaterialStore.getState().activeMaterial).toEqual(testMaterial)
    })

    it('should clear active material when null is passed', () => {
      const store = useMaterialStore.getState()
      const testMaterial = {
        id: 'lecture-1-slides',
        title: 'Lecture 1 Slides',
        document_type: 'file' as const,
        content_url: 'https://example.com/lecture-1-slides.pdf',
      }

      store.setActiveMaterial(testMaterial)
      expect(useMaterialStore.getState().activeMaterial).toEqual(testMaterial)

      store.setActiveMaterial(null)
      expect(useMaterialStore.getState().activeMaterial).toBeNull()
    })
  })

  describe('setCurrentPage', () => {
    it('should update current page number', () => {
      const store = useMaterialStore.getState()

      store.setCurrentPage(5)

      expect(useMaterialStore.getState().currentPage).toBe(5)
    })

    it('should not allow negative page numbers', () => {
      const store = useMaterialStore.getState()

      store.setCurrentPage(-1)

      expect(useMaterialStore.getState().currentPage).toBe(1)
    })
  })
})
