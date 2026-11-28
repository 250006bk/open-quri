import { createElement } from 'react'
import { startApp } from './app/startApp'
import DesktopShell from './shells/desktop/DesktopShell'
import DesktopFullScreenFrame from './shells/desktop/DesktopFullScreenFrame'

startApp({ layout: createElement(DesktopShell), fullScreen: createElement(DesktopFullScreenFrame) })
