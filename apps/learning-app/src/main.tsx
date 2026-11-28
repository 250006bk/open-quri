import { createElement } from 'react'
import { Outlet } from 'react-router-dom'
import { startApp } from './app/startApp'
import WebShell from './shells/web/WebShell'

startApp({ layout: createElement(WebShell), fullScreen: createElement(Outlet) })
