import { createElement } from 'react'
import { startApp } from './app/startApp'
import WebShell from './shells/web/WebShell'

startApp(createElement(WebShell))
