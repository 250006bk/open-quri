import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { HomeScreen, type CourseSchedule } from './home-screen'

const activeCourse: CourseSchedule = {
  courseSlug: 'active',
  courseTitle: '継続中コース',
  totalLectures: 3,
  nextLecture: { slug: 'l-next', title: '次回の講義', scheduledAt: '2026-06-10T10:00:00+09:00' },
}

const closedCourse: CourseSchedule = {
  courseSlug: 'closed',
  courseTitle: '終了コース',
  totalLectures: 5,
  closed: true,
  pastLecture: {
    slug: 'l-past',
    title: '終了コースの講義',
    scheduledAt: '2026-03-01T10:00:00+09:00',
  },
}

const today = new Date('2026-06-01T00:00:00+09:00')

describe('HomeScreen の提供終了したコース', () => {
  it('コースと予定のタイトルに選択済み locale を適用する', () => {
    render(
      <HomeScreen
        greeting="こんにちは"
        today={today}
        courseSchedules={[
          {
            courseSlug: 'ar-course',
            courseTitle: 'Quri: مقدمة في النماذج اللغوية',
            courseTitleLocale: 'ar',
            totalLectures: 1,
            nextLecture: {
              slug: 'lecture-01',
              title: '2026: أساسيات النماذج اللغوية',
              titleLocale: 'ar',
              scheduledAt: '2026-06-10T10:00:00+09:00',
            },
          },
        ]}
      />
    )

    for (const title of screen.getAllByText('Quri: مقدمة في النماذج اللغوية')) {
      expect(title).toHaveAttribute('lang', 'ar')
      expect(title).toHaveAttribute('dir', 'rtl')
    }
    expect(screen.getByText('2026: أساسيات النماذج اللغوية')).toHaveAttribute('lang', 'ar')
  })

  it('終了コースを受講中のコースに出さず、折りたたみ領域に入れる', async () => {
    const user = userEvent.setup()
    render(<HomeScreen greeting="こんにちは" courseSchedules={[activeCourse, closedCourse]} />)

    expect(screen.getByRole('button', { name: /継続中コース.*全3回/ })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /終了コース.*全5回/ })).toBeNull()

    const toggle = screen.getByRole('button', { name: /提供終了したコース/ })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await user.click(toggle)
    expect(screen.getByRole('button', { name: /終了コース.*全5回/ })).toBeInTheDocument()
  })

  it('折りたたみ領域から終了コースを開ける', async () => {
    const user = userEvent.setup()
    const onCourseClick = vi.fn()
    render(
      <HomeScreen
        greeting="こんにちは"
        courseSchedules={[activeCourse, closedCourse]}
        onCourseClick={onCourseClick}
      />
    )

    await user.click(screen.getByRole('button', { name: /提供終了したコース/ }))
    await user.click(screen.getByRole('button', { name: /終了コース.*全5回/ }))

    expect(onCourseClick).toHaveBeenCalledWith('closed')
  })

  it('終了コースの講義を直近のスケジュールに出さない', () => {
    render(
      <HomeScreen
        greeting="こんにちは"
        courseSchedules={[activeCourse, closedCourse]}
        today={today}
      />
    )

    expect(screen.getByText('次回の講義')).toBeInTheDocument()
    expect(screen.queryByText('終了コースの講義')).toBeNull()
  })

  it('終了コースだけでも折りたたみ領域を出し、受講中のコースの見出しは出さない', () => {
    render(<HomeScreen greeting="こんにちは" courseSchedules={[closedCourse]} />)

    expect(screen.getByRole('button', { name: /提供終了したコース/ })).toBeInTheDocument()
    expect(screen.queryByText('受講中のコース')).toBeNull()
  })

  it('終了コースがなければ折りたたみ領域を出さない', () => {
    render(<HomeScreen greeting="こんにちは" courseSchedules={[activeCourse]} />)

    expect(screen.queryByRole('button', { name: /提供終了したコース/ })).toBeNull()
  })
})
