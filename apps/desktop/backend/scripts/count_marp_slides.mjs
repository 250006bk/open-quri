// 標準入力の原稿の配列（JSON）を、learning-app と同じ marp-core と設定（render-slides.ts）で描き、枚数の配列（JSON）を標準出力に書く
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const learningApp = fileURLToPath(new URL('../../../learning-app/package.json', import.meta.url))
const { Marp } = createRequire(learningApp)('@marp-team/marp-core')
const marp = new Marp({ html: false, inlineSVG: false, math: 'katex' })
const markdowns = JSON.parse(readFileSync(0, 'utf8'))
const counts = markdowns.map((markdown) => marp.render(markdown, { htmlAsArray: true }).html.length)
process.stdout.write(JSON.stringify(counts))
