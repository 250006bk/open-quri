import { describe, expect, it } from 'vitest'
import { readFrameMessage } from './frame-message'

const report = (result: unknown) => ({ source: 'quri-artifact', type: 'report', result })
const check = (value: unknown) => ({ source: 'quri-artifact', type: 'check', report: value })

describe('readFrameMessage', () => {
  it('教材が知らせた結果を、決めた形のものだけ受け取る', () => {
    expect(
      readFrameMessage(
        report({ completed: true, score: 4, maxScore: 5, detail: '全問正解', extra: 'x' })
      )
    ).toEqual({
      type: 'report',
      result: { completed: true, score: 4, maxScore: 5, detail: '全問正解' },
    })
    expect(readFrameMessage(report({ completed: false }))).toEqual({
      type: 'report',
      result: { completed: false },
    })
  })

  it('決めた形でない結果は受け取らない', () => {
    expect(readFrameMessage(report({ completed: 'yes' }))).toBeNull()
    expect(readFrameMessage(report({ completed: true, score: '4' }))).toBeNull()
    expect(readFrameMessage(report({ completed: true, maxScore: Number.NaN }))).toBeNull()
    expect(readFrameMessage(report({ completed: true, detail: 3 }))).toBeNull()
    expect(readFrameMessage(report(null))).toBeNull()
    expect(readFrameMessage(report(Object.assign([], { completed: true })))).toBeNull()
  })

  it('教材の枠からの知らせでないものは受け取らない', () => {
    expect(readFrameMessage({ type: 'report', result: { completed: true } })).toBeNull()
    expect(readFrameMessage('report')).toBeNull()
    expect(readFrameMessage(null)).toBeNull()
  })

  it('検査の結果は、教材のコードが書き換えられるものとして、型に合わせて長さを抑え、quri.report を呼んだかは枠の言い分を使わずに受け取る', () => {
    const message = readFrameMessage(
      check({
        errors: [...Array.from({ length: 12 }, (_, i) => `e${i}`), 'x'.repeat(1000)],
        blocked: ['img-src https://example.com/x.png', 42],
        textLength: 120.7,
        overflowsWidth: 'true',
        interactive: -3,
        reported: true,
      })
    )

    expect(message).toEqual({
      type: 'check',
      report: {
        errors: Array.from({ length: 10 }, (_, i) => `e${i}`),
        blocked: ['img-src https://example.com/x.png'],
        textLength: 120,
        overflowsWidth: false,
        interactive: 0,
      },
    })
  })

  it('検査の結果の文字列は 300 文字までにする', () => {
    const message = readFrameMessage(check({ errors: ['x'.repeat(1000)] }))

    expect(message?.type === 'check' && message.report.errors[0]).toHaveLength(300)
  })

  it('検査の結果の欄がなければ、何もなかったものとして受け取る', () => {
    expect(readFrameMessage(check({}))).toEqual({
      type: 'check',
      report: {
        errors: [],
        blocked: [],
        textLength: 0,
        overflowsWidth: false,
        interactive: 0,
      },
    })
  })
})
