import { createElement } from 'react'
import { Route } from 'react-router-dom'
import { startApp } from './app/startApp'
import { startCheck } from './app/startCheck'
import ProjectPage from './pages/ProjectPage'
import DesktopShell from './shells/desktop/DesktopShell'
import DesktopFullScreenFrame from './shells/desktop/DesktopFullScreenFrame'

// メインプロセスが画面に出さないウィンドウで ?slide-check・?html-check を開いたときは、その検査だけをする
if (!startCheck(location.search)) {
  startApp({
    layout: createElement(DesktopShell),
    fullScreen: createElement(DesktopFullScreenFrame),
    extraRoute: createElement(Route, {
      path: '/projects/:projectId',
      element: createElement(ProjectPage),
    }),
  })
}
