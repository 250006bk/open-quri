import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { resolveReturnTo } from './returnTo'

// アプリのオリジンが何であっても成り立つこと（実装が比べるのに使う基準のホストを名指しした値も含めて）を確かめる
const appOrigin = fc.constantFrom('https://app.example', 'https://a.invalid', 'https://b.invalid')
const hosts = fc.constantFrom('evil.example', 'a.invalid', 'b.invalid', 'app.example')

// ブラウザは URL の中のタブと改行を読み飛ばすので、先頭の '/' と次の '/'・'\\' の間に挟んだ形を作る
const skipped = fc
  .array(fc.constantFrom('\t', '\n', '\r'), { maxLength: 3 })
  .map((parts) => parts.join(''))
const trickyPath = fc
  .tuple(
    skipped,
    fc.constantFrom('/', '\\'),
    skipped,
    fc.constantFrom('/', '\\', 'a'),
    skipped,
    hosts,
    fc.webPath()
  )
  .map(
    ([before, first, between, second, after, host, rest]) =>
      `${before}${first}${between}${second}${after}${host}${rest}`
  )

const returnTo = fc.oneof(
  { weight: 5, arbitrary: trickyPath },
  fc.string({ unit: 'binary' }),
  fc.webUrl(),
  fc.webPath()
)

describe('resolveReturnTo の性質', () => {
  it('どんな値でも、ブラウザがアプリの外のオリジンに解決する戻り先を返さない', () => {
    fc.assert(
      fc.property(returnTo, appOrigin, (value, origin) => {
        expect(new URL(resolveReturnTo(value), origin).origin).toBe(origin)
      }),
      // 基準のホストを名指しする形は、ホスト・オリジン・区切りが重なったときだけ作られるので、回数を増やして毎回当てる
      { numRuns: 1000 }
    )
  })

  it('アプリの中に解決される / 始まりのパスは、書き換えずにそのまま返す', () => {
    fc.assert(
      fc.property(
        fc.webPath().filter((path) => path.startsWith('/') && !path.startsWith('//')),
        (path) => {
          expect(resolveReturnTo(path)).toBe(path)
        }
      )
    )
  })
})
