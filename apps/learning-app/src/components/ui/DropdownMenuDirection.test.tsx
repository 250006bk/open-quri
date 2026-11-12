import { Provider as DirectionProvider } from '@radix-ui/react-direction'
import { describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from './dropdown-menu'

import {
  DropdownMenu as PublicDropdownMenu,
  DropdownMenuContent as PublicDropdownMenuContent,
  DropdownMenuItem as PublicDropdownMenuItem,
  DropdownMenuShortcut as PublicDropdownMenuShortcut,
  DropdownMenuSub as PublicDropdownMenuSub,
  DropdownMenuSubContent as PublicDropdownMenuSubContent,
  DropdownMenuSubTrigger as PublicDropdownMenuSubTrigger,
  DropdownMenuTrigger as PublicDropdownMenuTrigger,
} from '@quri/ui/dropdown-menu'

function LearningAppMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button">open app menu</button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuItem>
          First item
          <DropdownMenuShortcut>⌘K</DropdownMenuShortcut>
        </DropdownMenuItem>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>More actions</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Nested action</DropdownMenuItem>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function PublicMenu() {
  return (
    <PublicDropdownMenu>
      <PublicDropdownMenuTrigger asChild>
        <button type="button">open public menu</button>
      </PublicDropdownMenuTrigger>
      <PublicDropdownMenuContent>
        <PublicDropdownMenuItem>
          Public item
          <PublicDropdownMenuShortcut>⌘K</PublicDropdownMenuShortcut>
        </PublicDropdownMenuItem>
        <PublicDropdownMenuSub>
          <PublicDropdownMenuSubTrigger>More public actions</PublicDropdownMenuSubTrigger>
          <PublicDropdownMenuSubContent>
            <PublicDropdownMenuItem>Nested public action</PublicDropdownMenuItem>
          </PublicDropdownMenuSubContent>
        </PublicDropdownMenuSub>
      </PublicDropdownMenuContent>
    </PublicDropdownMenu>
  )
}

describe('RTL dropdown direction', () => {
  it('learning-app wrapper Portal が RTL を継承し、左矢印で submenu を開く', async () => {
    const user = userEvent.setup()
    render(
      <DirectionProvider dir="rtl">
        <LearningAppMenu />
      </DirectionProvider>
    )

    await user.click(screen.getByRole('button', { name: 'open app menu' }))
    const menu = screen.getByRole('menu')
    expect(menu).toHaveAttribute('dir', 'rtl')
    expect(document.querySelector('[data-radix-popper-content-wrapper]')).toHaveAttribute(
      'dir',
      'rtl'
    )

    const subTrigger = screen.getByRole('menuitem', { name: 'More actions' })
    expect(subTrigger.querySelector('svg')).toHaveClass('ms-auto', 'rtl:-scale-x-100')
    expect(screen.getByText('⌘K')).toHaveClass('ms-auto')

    await user.keyboard('{ArrowDown}{ArrowDown}')
    expect(document.activeElement).toHaveTextContent('More actions')
    await user.keyboard('{ArrowLeft}')
    const menus = await screen.findAllByRole('menu')
    const nestedMenu = menus[1]
    expect(nestedMenu).toHaveAttribute('dir', 'rtl')
    expect(within(nestedMenu).getByText('Nested action')).toBeInTheDocument()
  })

  it('@quri/ui の DropdownMenu Portal も RTL を継承する', async () => {
    const user = userEvent.setup()
    render(
      <DirectionProvider dir="rtl">
        <PublicMenu />
      </DirectionProvider>
    )

    await user.click(screen.getByRole('button', { name: 'open public menu' }))

    expect(screen.getByRole('menu')).toHaveAttribute('dir', 'rtl')
    expect(document.querySelector('[data-radix-popper-content-wrapper]')).toHaveAttribute(
      'dir',
      'rtl'
    )

    const subTrigger = screen.getByRole('menuitem', { name: 'More public actions' })
    expect(subTrigger.querySelector('svg')).toHaveClass('ms-auto', 'rtl:-scale-x-100')
    expect(screen.getByText('⌘K')).toHaveClass('ms-auto')
  })
})
