import { describe, expect, it } from 'vitest'
import { writtenArtifactOf } from './tool-artifact'
import { getToolLabel } from './tool-labels'

const completed = (toolName: string, result: unknown) =>
  ({ toolCallId: 'call-1', toolName, status: 'completed', output: { result } }) as const

describe('writtenArtifactOf', () => {
  it('保存した教材のツールの結果から、教材の種類と ID を返す', () => {
    expect(
      writtenArtifactOf(
        completed('write_slide_artifact', '{"status":"saved","artifact_id":"d1","slide_count":3}')
      )
    ).toEqual({ artifact: 'slides', id: 'd1' })
    expect(
      writtenArtifactOf(completed('edit_html_artifact', '{"status":"saved","artifact_id":"a1"}'))
    ).toEqual({ artifact: 'html', id: 'a1' })
  })

  it('断った結果や status のない結果は、ID があっても教材として扱わない', () => {
    for (const result of [
      '{"status":"refused","reason":"stale","message":"変更していません: 古い"}',
      '{"status":"refused","artifact_id":"d1"}',
      '{"artifact_id":"d1"}',
    ]) {
      expect(writtenArtifactOf(completed('write_slide_artifact', result))).toBeNull()
    }
  })

  it('結果の artifact_id が文字列でなければ、教材として扱わない', () => {
    expect(
      writtenArtifactOf(completed('write_slide_artifact', '{"status":"saved","id":"d1"}'))
    ).toBeNull()
    expect(
      writtenArtifactOf(completed('write_html_artifact', '{"status":"saved","artifact_id":3}'))
    ).toBeNull()
  })

  it('書いている途中は、結果に ID があっても教材として扱わない', () => {
    const running = {
      ...completed('write_slide_artifact', '{"status":"saved","artifact_id":"d1"}'),
      status: 'running',
    } as const

    expect(writtenArtifactOf(running)).toBeNull()
  })

  it('結果が JSON のオブジェクトでなくても例外を投げない', () => {
    for (const result of ['見つかりませんでした', 'null', '[]', '"d1"', 42, undefined]) {
      expect(writtenArtifactOf(completed('write_slide_artifact', result))).toBeNull()
    }
  })
})

// ツールの名前は AI が決めるので、表の引き方を誤ると Object.prototype の名前が教材のツールとして見つかり、表示が例外で落ちる
describe('Object.prototype にある名前のツール', () => {
  it.each(['__proto__', 'constructor', 'toString', 'hasOwnProperty'])(
    '%s を、知らないツールとして扱う',
    (toolName) => {
      expect(
        writtenArtifactOf(completed(toolName, '{"status":"saved","artifact_id":"a1"}'))
      ).toBeNull()
      expect(getToolLabel(toolName, 'completed')).toBe(getToolLabel('unknown_tool', 'completed'))
      expect(getToolLabel(toolName, 'running')).toBe(getToolLabel('unknown_tool', 'running'))
    }
  )
})
