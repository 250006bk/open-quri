import fc from 'fast-check'
import { describe, expect, it } from 'vitest'
import { buildFrameDocument } from './frame-document'

// 枠の口や CSP を出し抜こうとする断片と、行を数え違えさせる改行、nonce を付け損ねやすい script の開始タグ
const htmlish = fc.constantFrom(
  '</script>',
  '<script>',
  '<SCRIPT>',
  '<script/>',
  '<script/src="data:text/javascript,1">',
  '<script\ttype="module">',
  '<script\u2028>',
  '<script nonce=other>',
  '<svg><script>',
  '<!--',
  '-->',
  '<base href="https://example.com/">',
  '<meta http-equiv="Content-Security-Policy" content="default-src *">',
  '<meta http-equiv="refresh" content="0; url=https://example.com/">',
  '<plaintext>',
  '<!doctype html>',
  '\r\n',
  '\r',
  '\u2028'
)

// 教材の原稿はふつう doctype から始まるので、先頭に doctype があるものも多めに出す
const authored = fc.oneof(
  fc.string({ unit: 'binary' }),
  fc.string({ unit: 'grapheme' }),
  fc
    .tuple(
      fc.constantFrom('', '<!DOCTYPE html>', '<!doctype html>\n'),
      fc.array(fc.oneof(htmlish, fc.string({ unit: 'grapheme' })))
    )
    .map(([doctype, parts]) => doctype + parts.join(''))
)

/** 教材の原稿の前に置くもの（空の原稿の枠の文書） */
const prefixOf = (check: boolean) => buildFrameDocument('', { check })

/** CSP が script 要素に求める nonce */
function allowedNonce(check: boolean): string {
  const nonce = /script-src 'nonce-([^']+)'/.exec(prefixOf(check))?.[1]
  if (!nonce) throw new Error('CSP に script-src の nonce がない')
  return nonce
}

/** 枠の文書のうち、教材の原稿にあたる後ろの部分。前に置くものが原稿によって変わらないことも確かめる */
function bodyOf(html: string, check: boolean): string {
  const frame = buildFrameDocument(html, { check })
  expect(frame.startsWith(prefixOf(check))).toBe(true)
  return frame.slice(prefixOf(check).length)
}

const parse = (html: string) => new DOMParser().parseFromString(html, 'text/html')
const scriptsIn = (doc: Document) => [...doc.querySelectorAll('script')]
const policyIn = (doc: Document) =>
  doc.querySelector('meta[http-equiv="Content-Security-Policy"]')?.getAttribute('content')

describe('buildFrameDocument の性質', () => {
  it('前に置くものは原稿によって変わらず、原稿に足すのは script の開始タグの nonce だけで、取り除けば 1 文字も違わない', () => {
    fc.assert(
      fc.property(authored, fc.boolean(), (html, check) => {
        const added = new RegExp(
          `(<script) nonce=${allowedNonce(check)} (?=[\\t\\n\\f\\r />])`,
          'gi'
        )
        expect(bodyOf(html, check).replace(added, '$1')).toBe(html)
      })
    )
  })

  it('原稿に何が書かれていても、枠の文書の全体で、CSP と枠の口は前に置いたままで、script 要素は枠の口と原稿の分だけあり、どれにも CSP が許す nonce が付く', () => {
    fc.assert(
      fc.property(authored, fc.boolean(), (html, check) => {
        const alone = parse(prefixOf(check))
        const frame = parse(buildFrameDocument(html, { check }))
        const [hostScript, ...authoredScripts] = scriptsIn(frame)

        expect(policyIn(frame)).toBe(policyIn(alone))
        expect(hostScript.textContent).toBe(scriptsIn(alone)[0].textContent)
        expect(authoredScripts).toHaveLength(scriptsIn(parse(html)).length)
        expect(scriptsIn(frame).every((s) => s.getAttribute('nonce') === allowedNonce(check))).toBe(
          true
        )
      })
    )
  })

  it('前に置くものは 1 行で、CSP、枠の口の順に並び、枠の口の script で終わる', () => {
    for (const check of [true, false]) {
      const prefix = prefixOf(check)
      const csp = prefix.indexOf('<meta http-equiv="Content-Security-Policy"')

      // 例外の行番号を教材の原稿の行と合わせるため
      expect(prefix).not.toMatch(/[\r\n\u2028\u2029]/)
      expect(csp).toBeGreaterThanOrEqual(0)
      expect(prefix.indexOf('<script')).toBeGreaterThan(csp)
      expect(prefix.indexOf('</script>')).toBe(prefix.length - '</script>'.length)
    }
  })
})
