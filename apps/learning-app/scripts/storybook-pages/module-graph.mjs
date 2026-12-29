import path from 'node:path'
import ts from 'typescript'

const APP_DIR = 'apps/learning-app'
const CONFIG_DIR = `${APP_DIR}/.storybook/`
const PREVIEW = `${CONFIG_DIR}preview.tsx`
const STORY_FILE = /\.stories\.tsx?$/
const CSS_IMPORT = /@import\s+['"]([^'"]+)['"]/g
const CSS_COMMENT = /\/\*[\s\S]*?\*\//g
const PACKAGE_IMPORT = /^@quri\/([^/]+)\/(.+)$/
const BARREL = /\/index\.tsx?$/

/** Storybook の出力は learning-app からの相対パスなので、git と同じリポジトリからの相対パスにそろえる */
export const toRepoPath = (appPath) => path.posix.join(APP_DIR, appPath)

export const isStoryFile = (file) => STORY_FILE.test(file)

function resolveCssImport(specifier, cssPath, readAfter) {
  if (specifier.startsWith('.')) return path.posix.join(path.posix.dirname(cssPath), specifier)
  const [, name, entry] = PACKAGE_IMPORT.exec(specifier) ?? []
  if (!name) return null
  const packageDir = `packages/${name}`
  const target = JSON.parse(readAfter(`${packageDir}/package.json`) || '{}').exports?.[`./${entry}`]
  return target ? path.posix.join(packageDir, target) : null
}

export function collectImporters(stats, readAfter) {
  const importers = new Map()
  const add = (file, importer) => importers.set(file, [...(importers.get(file) ?? []), importer])

  for (const { id, reasons } of stats.modules) {
    for (const { moduleName } of reasons) add(toRepoPath(id), toRepoPath(moduleName))
  }
  // CSS の @import はビルド時に 1 つにまとめられて stats に残らないので、読み込み元から補う
  const visited = new Set()
  const addCssImports = (cssPath) => {
    if (visited.has(cssPath)) return
    visited.add(cssPath)
    for (const [, specifier] of readAfter(cssPath).replace(CSS_COMMENT, '').matchAll(CSS_IMPORT)) {
      const imported = resolveCssImport(specifier, cssPath, readAfter)
      if (imported === null) continue
      add(imported, cssPath)
      addCssImports(imported)
    }
  }
  const appCss = [...importers.keys()].filter(
    (file) => file.startsWith(`${APP_DIR}/src/`) && file.endsWith('.css')
  )
  appCss.forEach(addCssImports)
  return importers
}

const parse = (source) => ts.createSourceFile('module.tsx', source, ts.ScriptTarget.Latest)

const importedName = ({ name, propertyName }) => (propertyName ?? name).text

/** barrel が file を export し直している名前。barrel 自身も使っているか、名前が決まらない (export *) なら null */
function findReexportedNames(file, barrel, readAfter) {
  if (!BARREL.test(barrel)) return null
  const { statements } = parse(readAfter(barrel))
  if (statements.some(ts.isImportDeclaration)) return null
  const target = file.replace(/(\/index)?\.tsx?$/, '')
  const clauses = statements
    .filter(
      (statement) =>
        ts.isExportDeclaration(statement) &&
        statement.moduleSpecifier?.text.startsWith('.') &&
        path.posix.join(path.posix.dirname(barrel), statement.moduleSpecifier.text) === target
    )
    .map(({ exportClause }) => exportClause)
  const areNamed = clauses.every((clause) => clause && ts.isNamedExports(clause))
  if (clauses.length === 0 || !areNamed) return null
  return new Set(clauses.flatMap(({ elements }) => elements.map(({ name }) => name.text)))
}

/** user が names のどれかを import しているか。import 元は解決せず名前だけで比べ、使う名前が分からない書き方なら使うとみなす */
function mayImport(statements, names) {
  return statements.filter(ts.isImportDeclaration).some(({ importClause }) => {
    if (importClause?.name && names.has('default')) return true
    const bindings = importClause?.namedBindings
    if (!bindings) return false
    return (
      ts.isNamespaceImport(bindings) ||
      bindings.elements.some((element) => names.has(importedName(element)))
    )
  })
}

/** barrel が export する names を使うファイル。別の index.ts がさらに export し直していれば、その先までたどる */
function findUsersThrough(barrel, names, importers, readAfter, visited = new Set()) {
  if (visited.has(barrel)) return []
  visited.add(barrel)
  return (importers.get(barrel) ?? []).flatMap((user) => {
    const source = readAfter(user)
    const { statements } = parse(source)
    const clauses = statements
      .filter(ts.isExportDeclaration)
      .map(({ exportClause }) => exportClause)
    const isUnknown = clauses.some((clause) => !clause || !ts.isNamedExports(clause))
    if (isUnknown || source.includes('import(') || mayImport(statements, names)) return [user]

    const forwarded = clauses
      .flatMap(({ elements }) => [...elements])
      .filter((element) => names.has(importedName(element)))
      .map(({ name }) => name.text)
    if (forwarded.length === 0) return []
    return findUsersThrough(user, new Set(forwarded), importers, readAfter, visited)
  })
}

/** file を実際に使う読み込み元。index.ts は、export し直した名前を使うファイルまで見通す */
function findUsers(file, importers, readAfter) {
  return (importers.get(file) ?? []).flatMap((importer) => {
    const names = findReexportedNames(file, importer, readAfter)
    return names === null ? [importer] : findUsersThrough(importer, names, importers, readAfter)
  })
}

/** 変更したファイルから読み込み元をたどり、行き着いた Story のファイルとそこまでの距離、プレビュー全体に届くかを返す */
export function traceUsage(file, importers, readAfter) {
  const storyFiles = new Map()
  const visited = new Set([file])
  let isShared = file.startsWith(CONFIG_DIR)
  let frontier = [file]
  let distance = 0
  while (frontier.length > 0) {
    distance += 1
    const users = frontier.flatMap((current) => findUsers(current, importers, readAfter))
    frontier = []
    for (const user of users) {
      if (visited.has(user)) continue
      visited.add(user)
      if (user === PREVIEW) isShared = true
      if (isStoryFile(user)) storyFiles.set(user, distance)
      else frontier.push(user)
    }
  }
  return { file, isShared, storyFiles }
}
