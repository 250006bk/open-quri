import { describe, expect, it } from 'vitest'
import { buildFrameDocument } from './frame-document'

const POLICY =
  "default-src 'none'; script-src 'nonce-quri'; script-src-attr 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:; font-src data:; form-action 'none'; base-uri 'none'"

const authored = `<!DOCTYPE html>
<html lang="ja">
<head><title>クイズ</title><script>window.authored = true</script></head>
<body><button onclick="next()">次へ</button></body>
</html>`

function parse(html: string): Document {
  return new DOMParser().parseFromString(html, 'text/html')
}

describe('buildFrameDocument', () => {
  it.each([false, true])(
    '教材のどの文字よりも前に、外から何も読み込ませない CSP と教材の枠の口を置く（check: %s）',
    (check) => {
      const doc = parse(buildFrameDocument(authored, { check }))
      const [csp] = doc.head.querySelectorAll('meta[http-equiv="Content-Security-Policy"]')
      const [hostScript, authoredScript] = doc.querySelectorAll('script')

      expect(doc.compatMode).toBe('CSS1Compat')
      expect(csp.getAttribute('content')).toBe(POLICY)
      expect(csp.compareDocumentPosition(hostScript)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
      expect(hostScript.textContent).toContain('quri')
      expect(authoredScript.textContent).toBe('window.authored = true')
      // javascript: の URL を止めるため script 要素は nonce で許すので、口にも教材の script にも同じ nonce が付く
      expect([hostScript.nonce, authoredScript.nonce]).toEqual(['quri', 'quri'])
    }
  )

  it('教材の原稿は script 要素に nonce を足すほかは書き換えずに後ろに付け、教材の題や言語の指定も生かす', () => {
    const frame = buildFrameDocument(authored, { check: false })
    const doc = parse(frame)

    expect(frame.endsWith(authored.replace('<script>', '<script nonce=quri >'))).toBe(true)
    expect(doc.documentElement.lang).toBe('ja')
    expect(doc.title).toBe('クイズ')
    expect(doc.body.querySelector('button')?.textContent).toBe('次へ')
  })

  it('例外の行番号が教材の原稿の行と合うよう、前に置くものは 1 行に収め、教材の行も増やさない', () => {
    for (const check of [false, true]) {
      const frame = buildFrameDocument(authored, { check })
      expect(frame.split('\n')).toHaveLength(authored.split('\n').length)
    }
  })

  it('スクリプトの文字列の中にある script の開始タグにも、文字列を壊さずに nonce を足す', () => {
    const code =
      'document.write("<script>window.written = true</" + "script>"); window.SCRIPT = `<SCRIPT type="module">`'
    const doc = parse(buildFrameDocument(`<script>${code}</script>`, { check: false }))
    const authoredCode = doc.querySelectorAll('script')[1].textContent

    expect(authoredCode).toBe(
      code.replace('<script>', '<script nonce=quri >').replace('<SCRIPT ', '<SCRIPT nonce=quri  ')
    )
    expect(() => new Function(authoredCode)).not.toThrow()
  })
})
