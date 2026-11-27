import { describe, expect, it } from 'vitest'
import { parseQuriFigure } from '@/components/ui/chat-figure/parse-quri-figure'
import { getMockResponse } from './sample-responses'

const FIGURE_BLOCK = /```quri-figure\n([\s\S]*?)\n```/

describe('getMockResponse', () => {
  it('畳み込みの質問には、図の形式を含む回答を返す', () => {
    const { response } = getMockResponse('畳み込み層はなぜパラメータが少ないの？')
    const code = FIGURE_BLOCK.exec(response)?.[1]

    expect(code).toBeDefined()
    expect(parseQuriFigure(code!)).toMatchObject({ kind: 'neural_network' })
  })
})
