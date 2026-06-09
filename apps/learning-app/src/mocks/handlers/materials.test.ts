import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest'
import { setupServer } from 'msw/node'
import { materialsHandlers } from './materials'

const server = setupServer(...materialsHandlers)

describe('Materials API Handler', () => {
  beforeAll(() => server.listen())
  afterEach(() => server.resetHandlers())
  afterAll(() => server.close())

  it('受講中コース一覧を講義付きで返す', async () => {
    const response = await fetch('/v1/users/me/courses')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(Array.isArray(data)).toBe(true)
    expect(data[0]).toHaveProperty('slug', 'llm-2026s')
    expect(data[0]).toHaveProperty('title', 'LLM講座 2026 Spring')
    expect(data[0]).toHaveProperty('lectures')
    expect(Array.isArray(data[0].lectures)).toBe(true)
    expect(data[0].lectures.length).toBe(5)
  })

  it('コース詳細をCourseDetail形式で返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveProperty('slug', 'llm-2026s')
    expect(data).toHaveProperty('title', 'LLM講座 2026 Spring')
    expect(data).toHaveProperty('start_date', '2026-04-01')
  })

  it('存在しないコースに404を返す', async () => {
    const response = await fetch('/v1/courses/invalid-course')
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toHaveProperty('detail', 'Course not found')
  })

  it('講義一覧をLectureListItem形式で返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(Array.isArray(data)).toBe(true)
    expect(data.length).toBe(5)
    expect(data[0]).toHaveProperty('slug', 'lecture-01')
    expect(data[0]).toHaveProperty('title', '第1回 大規模言語モデルの基礎')
    expect(data[0]).toHaveProperty('scheduled_at')
  })

  it('講義詳細をLectureDetail形式で返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveProperty('slug', 'lecture-01')
    expect(data).toHaveProperty('title', '第1回 大規模言語モデルの基礎')
    expect(data).toHaveProperty('scheduled_at')
    expect(data).toHaveProperty('topics')
    expect(Array.isArray(data.topics)).toBe(true)
    expect(data).toHaveProperty('is_quiz_available', true)
  })

  it('存在しない講義に404を返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/non-existent')
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toHaveProperty('detail', 'Lecture not found')
  })
})
