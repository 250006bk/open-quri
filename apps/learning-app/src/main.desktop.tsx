import { createElement } from 'react'
import { startApp } from './app/startApp'
import DesktopShell from './shells/desktop/DesktopShell'

startApp(createElement(DesktopShell))
