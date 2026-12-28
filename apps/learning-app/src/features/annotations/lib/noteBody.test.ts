import { describe, expect, it } from 'vitest'
import { countNoteBodyChars, isNoteBodyBlank } from './noteBody'

describe('countNoteBodyChars', () => {
  it('サロゲートペアの絵文字は 1 字と数える（String.length の 2 ではない）', () => {
    expect(countNoteBodyChars('😀')).toBe(1)
  })
})

describe('isNoteBodyBlank', () => {
  it('半角・全角のスペースと改行だけなら空とみなす', () => {
    expect(isNoteBodyBlank(' \u3000\n\t')).toBe(true)
  })

  it('文字が 1 つでもあれば空ではない', () => {
    expect(isNoteBodyBlank(' あ ')).toBe(false)
  })
})
