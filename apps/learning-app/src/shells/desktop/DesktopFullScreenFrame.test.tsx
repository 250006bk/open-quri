import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { TestApiProvider } from '@/test/api-test-utils'
import DesktopFullScreenFrame from './DesktopFullScreenFrame'

describe('DesktopFullScreenFrame', () => {
  it('全画面のページ（教材・クイズ）を、デスクトップ版の枠の中に描く', () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <TestApiProvider>
          <MemoryRouter>
            <Routes>
              <Route element={<DesktopFullScreenFrame />}>
                <Route path="/" element={<p>教材の本文</p>} />
              </Route>
            </Routes>
          </MemoryRouter>
        </TestApiProvider>
      </QueryClientProvider>
    )

    expect(screen.getByText('教材の本文')).toBeInTheDocument()
  })
})
