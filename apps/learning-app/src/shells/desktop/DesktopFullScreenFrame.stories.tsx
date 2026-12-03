import type { Meta, StoryObj } from '@storybook/react-vite'
import { fn } from 'storybook/test'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { ImmersiveLayout } from '@/components/layout/ImmersiveLayout'
import DesktopFullScreenFrame from './DesktopFullScreenFrame'

const meta = {
  title: 'Shells/desktop/DesktopFullScreenFrame',
  component: DesktopFullScreenFrame,
  parameters: { layout: 'fullscreen' },
  render: () => (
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
  ),
} satisfies Meta<typeof DesktopFullScreenFrame>

export default meta
type Story = StoryObj<typeof meta>

// 閉じるボタンが、上端のウィンドウを動かす帯（信号機のボタンのある高さ）より下に来る
export const WithImmersivePage: Story = {}
