import { createRoot } from 'react-dom/client'
import { DesktopSetupPage } from './features/desktop-setup'
import './main.desktop-setup.css'

// メインプロセスが学習の画面の外観を OS の外観として渡す（themeChanged）ので、それに合わせる
const dark = window.matchMedia('(prefers-color-scheme: dark)')
const followTheme = () => document.documentElement.classList.toggle('dark', dark.matches)
followTheme()
dark.addEventListener('change', followTheme)

const root = document.getElementById('root')
if (!root) throw new Error('#root がありません')
// どちらで開くかは、メインプロセスが hash で渡す（apps/desktop の main/settings-view.ts）
createRoot(root).render(
  <DesktopSetupPage
    bridge={window.desktop}
    page={location.hash === '#settings' ? 'settings' : 'setup'}
  />
)
