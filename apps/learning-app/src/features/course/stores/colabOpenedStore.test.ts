import { beforeEach, describe, expect, it } from 'vitest'
import { useColabOpenedStore } from './colabOpenedStore'

describe('colabOpenedStore', () => {
  beforeEach(() => {
    useColabOpenedStore.setState({ openedMaterialIds: {} })
  })

  it('初期状態ではどの教材も Colab 未オープン', () => {
    expect(useColabOpenedStore.getState().openedMaterialIds).toEqual({})
  })

  it('markColabOpened で教材が「オープン済み」になる', () => {
    useColabOpenedStore.getState().markColabOpened('mat-1')
    expect(useColabOpenedStore.getState().openedMaterialIds['mat-1']).toBe(true)
  })

  it('別の教材のオープン状態は独立している', () => {
    useColabOpenedStore.getState().markColabOpened('mat-1')
    expect(useColabOpenedStore.getState().openedMaterialIds['mat-2']).toBeUndefined()
  })

  it('同じ教材を複数回 mark しても冪等（参照は変わらない）', () => {
    const { markColabOpened } = useColabOpenedStore.getState()
    markColabOpened('mat-1')
    const first = useColabOpenedStore.getState().openedMaterialIds
    markColabOpened('mat-1')
    expect(useColabOpenedStore.getState().openedMaterialIds).toBe(first)
  })
})
