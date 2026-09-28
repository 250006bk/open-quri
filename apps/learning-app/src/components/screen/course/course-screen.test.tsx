import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CourseScreen } from './course-screen'

describe('CourseScreen', () => {
  it('資料カードを入力欄と同じ幅の3列で表示する', () => {
    render(
      <CourseScreen
        title="サンプルコース"
        materials={[
          {
            id: 'material-1',
            title: 'サンプル教材',
            documentType: 'file',
            fileType: 'pdf',
            thumbnailUrl: null,
            externalUrl: null,
            isIndexingSkipped: false,
          },
        ]}
      />
    )

    const grid = screen.getByText('サンプル教材').closest('.grid')
    expect(grid).toHaveClass('sm:grid-cols-3')
  })
})
