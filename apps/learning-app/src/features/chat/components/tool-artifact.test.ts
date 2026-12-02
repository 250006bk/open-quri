import { describe, expect, it } from 'vitest'
import { writtenArtifactOf } from './tool-artifact'
import { getToolLabel } from './tool-labels'

const completed = (toolName: string, result: unknown) =>
  ({ toolCallId: 'call-1', toolName, status: 'completed', output: { result } }) as const

describe('writtenArtifactOf', () => {
  it('書き終えた教材のツールの結果から、教材の種類と ID を返す', () => {
    expect(
      writtenArtifactOf(completed('write_slides', '{"deck_id":"d1","slide_count":3}'))
    ).toEqual({ artifact: 'slides', id: 'd1' })
    expect(writtenArtifactOf(completed('edit_html_artifact', '{"artifact_id":"a1"}'))).toEqual({
      artifact: 'html',
      id: 'a1',
    })
  })

  it('ほかの種類の教材の欄に ID があっても、教材として扱わない', () => {
    expect(writtenArtifactOf(completed('write_slides', '{"artifact_id":"a1"}'))).toBeNull()
    expect(writtenArtifactOf(completed('write_html_artifact', '{"deck_id":"d1"}'))).toBeNull()
  })

  it('書いている途中は、結果に ID があっても教材として扱わない', () => {
    const running = { ...completed('write_slides', '{"deck_id":"d1"}'), status: 'running' } as const

    expect(writtenArtifactOf(running)).toBeNull()
  })

  it('結果が JSON のオブジェクトでなくても例外を投げない', () => {
    for (const result of ['見つかりませんでした', 'null', '[]', '"d1"', 42, undefined]) {
      expect(writtenArtifactOf(completed('write_slides', result))).toBeNull()
    }
  })
})

// ツールの名前は AI が決めるので、表の引き方を誤ると Object.prototype の名前が教材のツールとして見つかり、表示が例外で落ちる
describe('Object.prototype にある名前のツール', () => {
  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
    '%s を、知らないツールとして扱う',
    (toolName) => {
      expect(
        writtenArtifactOf(completed(toolName, '{"deck_id":"d1","artifact_id":"a1"}'))
      ).toBeNull()
      expect(getToolLabel(toolName, 'completed')).toBe(getToolLabel('unknown_tool', 'completed'))
      expect(getToolLabel(toolName, 'running')).toBe(getToolLabel('unknown_tool', 'running'))
    }
  )
})
