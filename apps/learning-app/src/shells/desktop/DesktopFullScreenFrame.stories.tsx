import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import createQueryClient from 'openapi-react-query'
import { api } from '@/lib/api'
import { ApiProvider } from '@/lib/api-context'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import DesktopFullScreenFrame from './DesktopFullScreenFrame'

const queryClient = new QueryClient()

const meta = {
  title: 'Shells/desktop/DesktopFullScreenFrame',
  component: DesktopFullScreenFrame,
  parameters: { layout: 'fullscreen' },
  render: () => (
    <QueryClientProvider client={queryClient}>
      <ApiProvider value={{ api: createQueryClient(api), client: api }}>
        <MemoryRouter>
          <Routes>
            <Route element={<DesktopFullScreenFrame />}>
              <Route
                path="/"
                element={
                  <ImmersiveLayout onClose={fn()}>
                    <div className="p-16 text-sm text-muted-foreground">教材の本文</div>
                  </ImmersiveLayout>
                }
              />
            </Route>
          </Routes>
        </MemoryRouter>
      </ApiProvider>
    </QueryClientProvider>
  ),
} satisfies Meta<typeof DesktopFullScreenFrame>

export default meta
type Story = StoryObj<typeof meta>

// 閉じるボタンが、上端のウィンドウを動かす帯（信号機のボタンのある高さ）より下に来る
export const WithImmersivePage: Story = {}
