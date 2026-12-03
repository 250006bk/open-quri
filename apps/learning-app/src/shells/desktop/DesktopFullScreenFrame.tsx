import { Outlet } from 'react-router-dom'

// 全画面のページ（教材・クイズ）の枠。上端の行がないので、ウィンドウを動かす帯を重ね、ページの上端の操作をその下へ下げる
export default function DesktopFullScreenFrame() {
  return (
    <div className="[--shell-inset-top:2.5rem]">
      <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-10 [-webkit-app-region:drag]" />
      <Outlet />
    </div>
  )
}
