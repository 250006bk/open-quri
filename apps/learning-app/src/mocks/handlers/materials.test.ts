import { describe, it, expect, beforeAll, afterEach, afterAll } from 'vitest'
import { setupServer } from 'msw/node'
import { materialsHandlers } from './materials'
import { setCurrentLocale, resetUserSettingsState } from './users'

const server = setupServer(...materialsHandlers)

describe('Materials API Handler', () => {
  beforeAll(() => server.listen())
  afterEach(() => {
    server.resetHandlers()
    resetUserSettingsState()
  })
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
    expect(data).toHaveProperty('quiz_disabled', false)
  })

  it('理解度チェック無効デモ用コースは quiz_disabled: true を返す', async () => {
    const response = await fetch('/v1/courses/ai-seminar-2026s')
    const data = await response.json()

    expect(response.status).toBe(200)
    expect(data).toHaveProperty('quiz_disabled', true)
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

  it('教材一覧はPDF表紙URLを返し、詳細用content_urlを含めない', async () => {
    const response = await fetch('/v1/courses/llm-2026s/materials')
    const data = (await response.json()) as Array<Record<string, unknown>>

    expect(data[0]?.thumbnail_url).toMatch(/^data:image\/svg\+xml/)
    expect(data[0]).not.toHaveProperty('content_url')
    expect(data.find((material) => material.file_type === 'ipynb')?.thumbnail_url).toBeNull()
  })

  it('存在しない講義に404を返す', async () => {
    const response = await fetch('/v1/courses/llm-2026s/lectures/non-existent')
    const data = await response.json()

    expect(response.status).toBe(404)
    expect(data).toHaveProperty('detail', 'Lecture not found')
  })

  describe('locale 連動 (currentLocale)', () => {
    it('locale=en で英訳ありコースの title が英語になる', async () => {
      setCurrentLocale('en')
      const response = await fetch('/v1/courses/llm-2026s')
      const data = await response.json()

      expect(data.title).toBe('LLM Course 2026 Spring')
    })

    it('locale=en で英訳なしコースは主言語 (ja) タイトルにフォールバックする', async () => {
      setCurrentLocale('en')
      const response = await fetch('/v1/courses/dl-2026s')
      const data = await response.json()

      expect(data.title).toBe('深層学習 応用講座 2026 Spring')
    })

    it('locale=ja で en 主言語コースは en タイトルにフォールバックする', async () => {
      resetUserSettingsState() // ja
      const response = await fetch('/v1/courses/ml-intro')
      const data = await response.json()

      expect(data.title).toBe('Intro to Machine Learning 2026')
    })

    it('locale=en で講義一覧の title が英語 / 英訳なし講義は ja フォールバックで返る', async () => {
      setCurrentLocale('en')
      const response = await fetch('/v1/courses/llm-2026s/lectures')
      const data = (await response.json()) as Array<{ slug: string; title: string }>

      const lec01 = data.find((l) => l.slug === 'lecture-01')
      const lec05 = data.find((l) => l.slug === 'lecture-05')
      expect(lec01?.title).toBe('Lecture 1: Fundamentals of Large Language Models')
      // lecture-05 は英訳なし → ja タイトルのままフォールバック
      expect(lec05?.title).toBe('第5回 RAG と応用')
    })

    it('受講中コース一覧 (ネスト講義含む) も locale 連動する', async () => {
      setCurrentLocale('en')
      const response = await fetch('/v1/users/me/courses')
      const data = (await response.json()) as Array<{
        slug: string
        title: string
        lectures: Array<{ slug: string; title: string }>
      }>

      const llm = data.find((c) => c.slug === 'llm-2026s')
      expect(llm?.title).toBe('LLM Course 2026 Spring')
      expect(llm?.lectures.find((l) => l.slug === 'lecture-02')?.title).toBe(
        'Lecture 2: Transformer Architecture'
      )
    })

    it('MaterialListItem の course_title / lecture_title は locale 連動し、教材 title は単一値のまま', async () => {
      setCurrentLocale('en')
      const response = await fetch('/v1/courses/llm-2026s/lectures/lecture-01/materials')
      const data = (await response.json()) as Array<{
        title: string
        course_title: string
        lecture_title: string
      }>

      expect(data[0].course_title).toBe('LLM Course 2026 Spring')
      expect(data[0].lecture_title).toBe('Lecture 1: Fundamentals of Large Language Models')
      // 教材タイトル自体はバイリンガル化対象外（単一 title）
      expect(data[0].title).toBe('講義スライド')
    })
  })
})
