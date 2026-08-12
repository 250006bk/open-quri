import { afterEach, describe, expect, it } from 'vitest'
import { supportsBulkDownload } from './bulkDownloadSupport'

/** `navigator.maxTouchPoints` は jsdom で読み取り専用のため defineProperty で差し替える */
function setMaxTouchPoints(value: unknown) {
  Object.defineProperty(navigator, 'maxTouchPoints', { value, configurable: true })
}

describe('supportsBulkDownload', () => {
  const original = navigator.maxTouchPoints

  afterEach(() => {
    setMaxTouchPoints(original)
  })

  it('タッチ非対応（maxTouchPoints = 0）なら一括ダウンロードを提供できる', () => {
    setMaxTouchPoints(0)
    expect(supportsBulkDownload()).toBe(true)
  })

  it('タッチ主体の端末（maxTouchPoints > 0）では提供できない', () => {
    setMaxTouchPoints(5)
    expect(supportsBulkDownload()).toBe(false)
  })

  it('iPad のように Mac を名乗る端末でも、タッチ点数で除外できる', () => {
    // iPadOS Safari は UA に "Macintosh" を含むため UA 判定では見分けられないが、
    // maxTouchPoints は 5 を返す。判定を UA に置き換えるとこのケースを取りこぼす
    setMaxTouchPoints(5)
    expect(supportsBulkDownload()).toBe(false)
  })

  it('maxTouchPoints を持たない環境では提供できる扱いにする', () => {
    setMaxTouchPoints(undefined)
    expect(supportsBulkDownload()).toBe(true)
  })
})
