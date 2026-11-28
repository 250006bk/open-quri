import { pageTitle } from '../pageTitle'
import { useSidebarEntries } from './useSidebarEntries'

// いま開いている画面の題名（サイドバーに並べている講座・スレッドから引く。分からなければ null）
export function useCurrentPageTitle(): string | null {
  return pageTitle(useSidebarEntries())
}
