// 図の形式（figure/quri-figure.json）の検証関数を、ajv の standalone で前もって生成する。
// ブラウザで ajv にスキーマをコンパイルさせると new Function を使うため、実行時にはコード生成をしない。
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import Ajv2020 from 'ajv/dist/2020.js'
import standaloneCode from 'ajv/dist/standalone/index.js'

const packageDir = join(dirname(fileURLToPath(import.meta.url)), '..')
const root = join(packageDir, 'figure')
// 出力先は固定する（引数から受け取らない）
const out = join(packageDir, 'ts-client', 'figure-validator.mjs')
const read = (path) => JSON.parse(readFileSync(path, 'utf8'))
const schemaDir = join(root, 'schemas')
const schemas = readdirSync(schemaDir).map((name) => read(join(schemaDir, name)))

// unicode: false で文字数を length で数え、実行時のヘルパー（require）を出力に含めない。
// inlineRefs: false で、共通の定義を参照先ごとに展開せず 1 つの関数にまとめる。
const ajv = new Ajv2020({
  schemas,
  allowUnionTypes: true,
  inlineRefs: false,
  unicode: false,
  messages: false,
  code: { source: true, esm: true },
})
ajv.addSchema(read(join(root, 'quri-figure.json')))
const code = standaloneCode(ajv, { validateQuriFigure: 'quri-figure' })
const header = '// 自動生成。figure/ の JSON Schema を変えたら pnpm generate:figure で作り直す。\n'
writeFileSync(out, `${header}${code}`)
writeFileSync(
  out.replace(/\.mjs$/, '.d.mts'),
  `${header}import type { QuriFigure } from './figure'\n\nexport type * from './figure'\n\n/** 図の形式の JSON Schema で検証する。通れば data は QuriFigure。 */\nexport declare const validateQuriFigure: (data: unknown) => data is QuriFigure\n`
)
