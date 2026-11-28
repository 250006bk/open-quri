import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import DesktopFullScreenFrame from './DesktopFullScreenFrame'

describe('DesktopFullScreenFrame', () => {
  it('全画面のページ（教材・クイズ）を、デスクトップ版の枠の中に描く', () => {
    render(
      <MemoryRouter>
        <Routes>
          <Route element={<DesktopFullScreenFrame />}>
            <Route path="/" element={<p>教材の本文</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    )

    expect(screen.getByText('教材の本文')).toBeInTheDocument()
  })
})
