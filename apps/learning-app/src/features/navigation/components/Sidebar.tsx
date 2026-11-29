import { type SidebarConnections, useSidebarData } from '../hooks/useSidebarData'
import { SidebarContent } from './SidebarContent'

// サイドバー。シェルは開閉と、どの枠に置くかと、ほかの機能が持つ操作を渡すことだけを受け持つ
export function Sidebar(connections: Readonly<SidebarConnections>) {
  return <SidebarContent {...useSidebarData(connections)} />
}
