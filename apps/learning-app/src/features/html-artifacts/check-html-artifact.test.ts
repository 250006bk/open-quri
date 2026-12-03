import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkHtmlArtifact } from './check-html-artifact'
import { buildFrameDocument } from './frame-document'

const HTML = '<button onclick="next()">次へ</button>'

const cleanReport = {
  errors: [],
  blocked: [],
  textLength: 2,
  overflowsWidth: false,
  interactive: 1,
}

function frame(): HTMLIFrameElement {
  const iframe = document.querySelector('iframe')
  if (!iframe) throw new Error('検査の枠がありません')
  return iframe
}

function sendFrom(source: Window | null, data: unknown) {
  window.dispatchEvent(new MessageEvent('message', { data, source, origin: 'null' }))
}

const check = (report: unknown) => ({ source: 'quri-artifact', type: 'check', report })
const report = (result: unknown) => ({ source: 'quri-artifact', type: 'report', result })

afterEach(() => {
  vi.useRealTimers()
})

describe('checkHtmlArtifact', () => {
  it('表示と同じ囲い（同じ文書、allow-same-origin のない sandbox）で教材を描いて検査する', () => {
    void checkHtmlArtifact(HTML).catch(() => undefined)

    expect(frame().getAttribute('sandbox')).toBe('allow-scripts')
    expect(frame().srcdoc).toBe(buildFrameDocument(HTML, { check: true }))
    // 作り方（guide.md）が求める一番狭い幅で確かめる（狭い幅で収まれば、広い幅でははみ出しにくい）
    expect(frame().style.width).toBe('360px')
    sendFrom(frame().contentWindow, check(cleanReport))
  })

  it('その枠から届いた検査の結果を返し、枠を片付ける', async () => {
    const result = checkHtmlArtifact(HTML)
    sendFrom(frame().contentWindow, check({ ...cleanReport, errors: ['x'.repeat(1000)] }))

    await expect(result).resolves.toEqual({
      ...cleanReport,
      errors: ['x'.repeat(300)],
      reported: false,
    })
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('検査の結果より前に約束の形の quri.report が届いていれば、知らせたものとする', async () => {
    const result = checkHtmlArtifact(HTML)
    sendFrom(frame().contentWindow, report({ completed: true, score: 1 }))
    sendFrom(frame().contentWindow, check({ ...cleanReport, reported: false }))

    await expect(result).resolves.toEqual({ ...cleanReport, reported: true })
  })

  it('約束の形でない quri.report しか届かなければ、枠が知らせたと言っても知らせていないものとする', async () => {
    const result = checkHtmlArtifact(HTML)
    sendFrom(frame().contentWindow, report({ score: 3 }))
    sendFrom(frame().contentWindow, report(undefined))
    sendFrom(frame().contentWindow, check({ ...cleanReport, reported: true }))

    await expect(result).resolves.toEqual({ ...cleanReport, reported: false })
  })

  it('枠の外から届いた結果は受け取らない', async () => {
    const result = checkHtmlArtifact(HTML)
    sendFrom(window, report({ completed: true }))
    sendFrom(window, check({ ...cleanReport, textLength: 99 }))
    sendFrom(frame().contentWindow, check(cleanReport))

    await expect(result).resolves.toEqual({ ...cleanReport, reported: false })
  })

  it('枠が外れて contentWindow がないときに、送り主のない知らせが届いても受け取らない', async () => {
    vi.useFakeTimers()
    const result = checkHtmlArtifact(HTML)
    const rejected = expect(result).rejects.toThrow()
    // ブラウザでは外れた枠の contentWindow は null になるが、jsdom は contentWindow を残すので null にして再現する
    Object.defineProperty(frame(), 'contentWindow', { value: null })

    sendFrom(null, check(cleanReport))
    await vi.advanceTimersByTimeAsync(15_000)

    await rejected
  })

  it('15 秒たっても結果が来なければ失敗にし、枠を片付ける（教材が止まらなくても検査の列を詰まらせない）', async () => {
    vi.useFakeTimers()
    const result = checkHtmlArtifact(HTML)
    const rejected = expect(result).rejects.toThrow()

    await vi.advanceTimersByTimeAsync(15_000)

    await rejected
    expect(document.querySelector('iframe')).toBeNull()
  })
})
