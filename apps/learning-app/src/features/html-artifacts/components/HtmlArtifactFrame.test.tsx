import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { buildFrameDocument } from '../frame-document'
import { HtmlArtifactFrame } from './HtmlArtifactFrame'

const HTML = '<button onclick="quri.report({ completed: true })">終える</button>'

// 囲った枠（opaque origin）からのメッセージは、origin が 'null' になる
function sendFrom(source: Window | null, data: unknown, origin = 'null') {
  window.dispatchEvent(new MessageEvent('message', { data, source, origin }))
}

const report = (result: unknown) => ({ source: 'quri-artifact', type: 'report', result })

describe('HtmlArtifactFrame', () => {
  it('教材を、アプリに触れない囲い（allow-same-origin のない sandbox と CSP）で描く', () => {
    render(<HtmlArtifactFrame html={HTML} title="二分探索" onReport={vi.fn()} />)

    const frame = screen.getByTitle<HTMLIFrameElement>('二分探索')
    expect(frame.getAttribute('sandbox')).toBe('allow-scripts')
    expect(frame.srcdoc).toBe(buildFrameDocument(HTML, { check: false }))
  })

  it('自分の枠の教材が知らせた結果だけを受け取る', () => {
    const onReport = vi.fn()
    render(<HtmlArtifactFrame html={HTML} title="二分探索" onReport={onReport} />)
    const own = screen.getByTitle<HTMLIFrameElement>('二分探索').contentWindow

    sendFrom(window, report({ completed: false }))
    sendFrom(own, report({ completed: 'yes' }))
    sendFrom(own, report({ completed: true }), 'https://evil.example')
    sendFrom(own, { source: 'quri-artifact', type: 'check', report: {} })
    sendFrom(own, report({ completed: true, score: 4, maxScore: 5 }))

    expect(onReport).toHaveBeenCalledExactlyOnceWith({ completed: true, score: 4, maxScore: 5 })
  })

  it('枠が外れて contentWindow がないときに、送り主のない知らせが届いても受け取らない', () => {
    const onReport = vi.fn()
    render(<HtmlArtifactFrame html={HTML} title="二分探索" onReport={onReport} />)
    // ブラウザでは外れた枠の contentWindow は null になるが、jsdom は contentWindow を残すので null にして再現する
    Object.defineProperty(screen.getByTitle('二分探索'), 'contentWindow', { value: null })

    sendFrom(null, report({ completed: true }))

    expect(onReport).not.toHaveBeenCalled()
  })
})
