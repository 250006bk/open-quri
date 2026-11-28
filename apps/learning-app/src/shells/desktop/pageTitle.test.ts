import { describe, expect, it } from 'vitest'
import type { SidebarChat, SidebarCourse } from '@/components/layout/sidebar'
import { pageTitle } from './pageTitle'

const courses: SidebarCourse[] = [
  {
    slug: 'llm-2026s',
    title: 'LLM講座 2026 Spring',
    lectures: [{ slug: 'lecture-01', title: '第1回: LLMの概要と歴史' }],
  },
]
const recentChats: SidebarChat[] = [{ id: 'chat-1', title: 'Attention機構の直感的な理解' }]

describe('pageTitle', () => {
  it('チャットを開いているときは、そのスレッドの題名', () => {
    expect(pageTitle({ courses, recentChats, activeChatId: 'chat-1' })).toBe(
      'Attention機構の直感的な理解'
    )
  })

  it('講義を開いているときは、講義の題名', () => {
    expect(
      pageTitle({
        courses,
        recentChats,
        activeCourseSlug: 'llm-2026s',
        activeLectureSlug: 'lecture-01',
      })
    ).toBe('第1回: LLMの概要と歴史')
  })

  it('講座を開いているときは、講座の題名', () => {
    expect(pageTitle({ courses, recentChats, activeCourseSlug: 'llm-2026s' })).toBe(
      'LLM講座 2026 Spring'
    )
  })

  it('題名の分からない画面（ホーム、一覧にまだないスレッドなど）では出さない', () => {
    expect(pageTitle({ courses, recentChats })).toBeNull()
    expect(pageTitle({ courses, recentChats, activeChatId: 'chat-unknown' })).toBeNull()
  })
})
