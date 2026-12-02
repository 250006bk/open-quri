import { createElement } from 'react'
import { startApp } from './app/startApp'
import { startSlideCheck } from './app/startSlideCheck'
import DesktopShell from './shells/desktop/DesktopShell'
import DesktopFullScreenFrame from './shells/desktop/DesktopFullScreenFrame'

// メインプロセスが画面に出さない窓で ?slide-check を開いたときは、スライドの検査だけをする
if (new URLSearchParams(location.search).has('slide-check')) {
  startSlideCheck()
} else {
  startApp({
    layout: createElement(DesktopShell),
    fullScreen: createElement(DesktopFullScreenFrame),
  })
}
