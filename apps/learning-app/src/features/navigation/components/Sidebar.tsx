import { useSidebarData } from '../hooks/useSidebarData'
import { SidebarContent } from './SidebarContent'

// サイドバー。シェルは開閉と、どの枠に置くかだけを決める
export function Sidebar({ onOpenSettings }: Readonly<{ onOpenSettings: () => void }>) {
  return <SidebarContent {...useSidebarData({ onSettings: onOpenSettings })} />
}
