// 「言語マスタに言語を足し、辞書を置くだけで (コード変更なしで) UI 言語を追加できる」
// という契約を CI で検証するガード。
// 合成言語を一時的にマスタへ追加し、部分辞書を置いた状態で learning-app の
// vitest の jsdom 単体テスト (unit project) を実行する。終了時は成否にかかわらずファイルを元に戻す。
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const appDir = fileURLToPath(new URL('..', import.meta.url))
const masterPath = fileURLToPath(
  new URL('../../../packages/contracts/locales/locales.json', import.meta.url),
)
const dictDir = new URL('../src/i18n/locales/', import.meta.url)

// 左から右へ書く ISO 639-1 コードのみ (RTL は表示検証の対象外)
const CANDIDATES = ['de', 'it', 'pt', 'nl', 'sv', 'pl', 'ko']

const originalMaster = readFileSync(masterPath, 'utf8')
const master = JSON.parse(originalMaster)
const code = CANDIDATES.find(
  (c) =>
    !master.some((entry) => entry.code === c) &&
    !existsSync(new URL(`${c}.json`, dictDir)),
)
if (!code) {
  console.error(
    'check-locale-addition: 未使用の候補コードがありません。CANDIDATES を拡張してください。',
  )
  process.exit(1)
}

const dictPath = fileURLToPath(new URL(`${code}.json`, dictDir))

// 部分辞書: プレースホルダ ({…}) を含まない最初のキーだけを翻訳済みとする
const en = JSON.parse(readFileSync(new URL('en.json', dictDir), 'utf8'))
const key = Object.keys(en).find((k) => !en[k].includes('{'))
if (!key) {
  console.error('check-locale-addition: en.json にプレースホルダ無しのキーがありません。')
  process.exit(1)
}

const entry = {
  code,
  global_label: 'Locale addition check',
  local_label: 'Locale addition check',
  direction: 'ltr',
  has_ui_dictionary: true,
}
// 既存の「1 エントリ 1 行」形式を保つ
const lines = originalMaster.trimEnd().replace(/\n?\]$/, '')
const newMaster = `${lines},\n  ${JSON.stringify(entry).replace(/([{,])"/g, '$1 "').replace(/}$/, ' }').replace(/":(?! )/g, '": ')}\n]\n`

let restored = false
function restore() {
  if (restored) return
  restored = true
  writeFileSync(masterPath, originalMaster)
  if (existsSync(dictPath)) unlinkSync(dictPath)
}
for (const sig of ['SIGINT', 'SIGTERM']) {
  process.on(sig, () => {
    restore()
    process.exit(1)
  })
}

let status = 1
try {
  JSON.parse(newMaster) // 生成したマスタが壊れていないことを事前確認
  writeFileSync(masterPath, newMaster)
  writeFileSync(dictPath, `${JSON.stringify({ [key]: `[${code}] ${en[key]}` }, null, 2)}\n`)
  console.log(`check-locale-addition: 合成言語 "${code}" を追加して vitest を実行します`)
  // PATH 経由で pnpm を解決しないよう、node で vitest の CLI を直接実行する
  const vitestCli = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url))
  if (!existsSync(vitestCli)) {
    console.error(`check-locale-addition: vitest の CLI が見つかりません: ${vitestCli}`)
  } else {
    const result = spawnSync(process.execPath, [vitestCli, 'run', '--project', 'unit'], {
      cwd: appDir,
      stdio: 'inherit',
      env: process.env,
    })
    status = result.status ?? 1
    if (result.error) console.error(result.error)
  }
} finally {
  restore()
}
process.exit(status)
