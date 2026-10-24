import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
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
})
