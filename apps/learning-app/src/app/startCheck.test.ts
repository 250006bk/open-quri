import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkHtmlArtifact } from '@/features/html-artifacts'
import { checkSlides } from '@/features/slide-artifacts'
import { startCheck } from './startCheck'

afterEach(() => {
  delete window.quriCheckHost
})

describe('startCheck', () => {
  it.each([
    ['?slide-check', checkSlides],
    ['?html-check', checkHtmlArtifact],
  ])('検査用のウィンドウ（%s）では、その検査を preload の口に登録する', (search, check) => {
    const register = vi.fn()
    window.quriCheckHost = { register }

    expect(startCheck(search)).toBe(true)
    expect(register).toHaveBeenCalledExactlyOnceWith(check)
  })

  it('検査用のウィンドウでなければ何も登録せず、アプリを起動させる', () => {
    const register = vi.fn()
    window.quriCheckHost = { register }

    expect(startCheck('')).toBe(false)
    expect(register).not.toHaveBeenCalled()
  })
})
