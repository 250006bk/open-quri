import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { CourseScreen } from './course-screen'
import type { CourseMaterialItem } from './course-screen'

const materials: CourseMaterialItem[] = [
  {
    id: 'material-1',
    title: 'サンプル教材',
    documentType: 'file',
    fileType: 'pdf',
    thumbnailUrl: null,
    externalUrl: null,
    isIndexingSkipped: false,
  },
]

describe('CourseScreen', () => {
  it('旧 API のコース言語が不明な場合は本文を自動判定する', () => {
    render(
      <CourseScreen
        title="Quri: مقدمة في النماذج اللغوية"
        lectures={[
          { slug: 'lecture-01', title: '2026: أساسيات النماذج اللغوية', titleLocale: 'ar' },
        ]}
      />
    )

    expect(screen.getByText('Quri: مقدمة في النماذج اللغوية')).toHaveAttribute('lang', '')
    expect(screen.getByText('Quri: مقدمة في النماذج اللغوية')).toHaveAttribute('dir', 'auto')
    expect(screen.getByText('2026: أساسيات النماذج اللغوية')).toHaveAttribute('dir', 'rtl')
  })

  it('新レイアウト未指定なら資料カードを2列で表示し、種別アイコンを出さない', () => {
    render(<CourseScreen title="サンプルコース" materials={materials} />)

    const grid = screen.getByText('サンプル教材').closest('.grid')
    expect(grid).toHaveClass('sm:grid-cols-2')
    expect(screen.queryByRole('img')).toBeNull()
  })

  it('新レイアウトなら資料カードを入力欄と同じ幅の3列で表示し、種別アイコンを出す', () => {
    render(<CourseScreen title="サンプルコース" materials={materials} materialCardLayout />)

    const card = screen.getByText('サンプル教材').closest('[data-card-body]')?.parentElement
    const grid = card?.parentElement
    expect(grid).toHaveClass('sm:grid-cols-3')
    expect(screen.getByRole('img')).toBeInTheDocument()
  })

  describe('提供終了したコース', () => {
    it('提供終了の案内を表示する', () => {
      render(<CourseScreen title="サンプルコース" closed />)

      expect(screen.getByRole('status')).toHaveTextContent('このコースの提供は終了しました')
    })

    it('継続中のコースでは案内を表示しない', () => {
      render(<CourseScreen title="サンプルコース" />)

      expect(screen.queryByRole('status')).toBeNull()
    })

    it('教材が空なら、空状態を終了向けの文言で表示する', () => {
      render(<CourseScreen title="サンプルコース" closed materials={[]} />)

      expect(screen.getByText('提供終了のため、教材は表示されません。')).toBeInTheDocument()
    })

    it('継続中のコースで教材が空なら、教材の見出しも空状態も出さない', () => {
      render(<CourseScreen title="サンプルコース" materials={[]} />)

      expect(screen.queryByText('資料')).toBeNull()
      expect(screen.queryByText('提供終了のため、教材は表示されません。')).toBeNull()
    })

    it('過去のチャットと講義（理解度チェックの入口）への導線を残す', async () => {
      const user = userEvent.setup()
      const onChatClick = vi.fn()
      const onLectureClick = vi.fn()
      render(
        <CourseScreen
          title="サンプルコース"
          closed
          chats={[{ id: 'chat-1', title: '過去のチャット' }]}
          lectures={[
            { slug: 'lecture-01', title: '第1回', scheduledAt: '2026-04-01T10:00:00+09:00' },
          ]}
          onChatClick={onChatClick}
          onLectureClick={onLectureClick}
        />
      )

      await user.click(screen.getByText('過去のチャット'))
      await user.click(screen.getByText('第1回'))

      expect(onChatClick).toHaveBeenCalledWith({ id: 'chat-1', title: '過去のチャット' })
      expect(onLectureClick).toHaveBeenCalledWith(expect.objectContaining({ slug: 'lecture-01' }))
    })
  })
})
