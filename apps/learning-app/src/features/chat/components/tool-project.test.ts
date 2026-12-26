import { describe, expect, it } from 'vitest'
import type { ToolCallStep } from '../stores/chatStore'
import { shownSteps } from './tool-project'

function update(
  toolCallId: string,
  status: 'saved' | 'refused',
  input?: Record<string, unknown>
): ToolCallStep {
  return {
    type: 'tool_call',
    toolCallId,
    toolName: 'update_project',
    status: 'completed',
    input,
    output: { result: JSON.stringify({ status, project_id: 'p-1' }) },
  }
}

const shownIds = (steps: ToolCallStep[]) => shownSteps(steps).map((step) => step.toolCallId)

describe('shownSteps', () => {
  it.each<[string, ToolCallStep[], string[]]>([
    [
      '同じ項目をやり直して保存できたら、断られた変更を出さない',
      [
        update('refused', 'refused', { title: '長い' }),
        update('saved', 'saved', { title: '短い' }),
      ],
      ['saved'],
    ],
    [
      '別の項目だけを保存できたら、断られた変更も出す',
      [
        update('refused', 'refused', { title: '長い' }),
        update('saved', 'saved', { goal: 'ゴール' }),
      ],
      ['refused', 'saved'],
    ],
    [
      '断られた 2 つの項目の片方だけを保存できたら、断られた変更も出す',
      [
        update('refused', 'refused', { title: '長い', goal: 'ゴール' }),
        update('saved', 'saved', { title: null, goal: 'ゴール' }),
      ],
      ['refused', 'saved'],
    ],
    [
      '断られた 2 つの項目を別々に保存できたら、断られた変更を出さない',
      [
        update('refused', 'refused', { title: '長い', goal: 'ゴール' }),
        update('goal', 'saved', { goal: 'ゴール' }),
        update('title', 'saved', { title: '短い' }),
      ],
      ['goal', 'title'],
    ],
    [
      '保存した後に同じ項目を断られたら、断られた変更も出す',
      [
        update('saved', 'saved', { title: '短い' }),
        update('refused', 'refused', { title: '長い' }),
      ],
      ['saved', 'refused'],
    ],
    [
      '断られた説明をやり直して保存できたら、断られた変更を出さない',
      [
        update('refused', 'refused', { description: '長い' }),
        update('saved', 'saved', { description: '短い' }),
      ],
      ['saved'],
    ],
    [
      'どの項目を変えようとしたか分からない、断られた変更は出す',
      [update('refused', 'refused'), update('saved', 'saved', { title: '短い' })],
      ['refused', 'saved'],
    ],
  ])('%s', (_, steps, expected) => {
    expect(shownIds(steps)).toEqual(expected)
  })
})
