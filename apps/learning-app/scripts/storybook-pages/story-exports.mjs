import ts from 'typescript'

const CLOSING = new Set(['}', ']', ')'])

/** `{ children: … }` や `props.children` の children は、同じ名前の宣言を使っているわけではない */
function isPropertyName(node) {
  const { parent } = node
  return (
    ((ts.isPropertyAssignment(parent) ||
      ts.isMethodDeclaration(parent) ||
      ts.isPropertyAccessExpression(parent) ||
      ts.isPropertySignature(parent) ||
      ts.isJsxAttribute(parent)) &&
      parent.name === node) ||
    (ts.isBindingElement(parent) && parent.propertyName === node)
  )
}

function collectUses(node, found = new Set()) {
  if (ts.isIdentifier(node) && !isPropertyName(node)) found.add(node.text)
  // forEachChild は、真とみなす値が返ると残りの子を飛ばす
  ts.forEachChild(node, (child) => {
    collectUses(child, found)
  })
  return found
}

/** 空白とコメントを除いた字句の並び */
function collectTokens(node, file) {
  if (ts.isJSDoc(node) || (ts.isJsxExpression(node) && !node.expression)) return []
  const children = node.getChildren(file)
  if (children.length > 0) return children.flatMap((child) => collectTokens(child, file))
  const text = node.getText(file)
  return ts.isJsxText(node) ? [text.replace(/\s+/g, ' ').trim()] : [text]
}

function normalize(node, file) {
  const tokens = collectTokens(node, file).filter((token) => token !== '')
  return tokens
    .filter((token, index) => token !== ',' || !CLOSING.has(tokens[index + 1]))
    .join('\0')
}

function declareImports({ importClause, moduleSpecifier }) {
  if (!importClause) return []
  const { name, namedBindings } = importClause
  const from = moduleSpecifier.text
  const declare = (local, imported) => [local.text, { text: imported, from, uses: [] }]
  if (namedBindings && ts.isNamespaceImport(namedBindings))
    return [declare(namedBindings.name, '*')]
  return [
    ...(name ? [declare(name, 'default')] : []),
    ...(namedBindings?.elements ?? []).map(({ name: local, propertyName }) =>
      declare(local, (propertyName ?? local).text)
    ),
  ]
}

/** `export { a as B }` は、B を a を使う宣言とみなす。`export { B }` は元の宣言がそのまま B になる */
function declareExports({ exportClause, moduleSpecifier }) {
  if (!exportClause || !ts.isNamedExports(exportClause)) return []
  return exportClause.elements
    .filter(({ propertyName }) => propertyName || moduleSpecifier)
    .map(({ name, propertyName }) => {
      const source = (propertyName ?? name).text
      const from = moduleSpecifier?.text ?? ''
      return [name.text, { text: `${source}\0${from}`, uses: moduleSpecifier ? [] : [source] }]
    })
}

function namesOf(statement) {
  if (ts.isExportAssignment(statement)) return ['default']
  if (ts.isVariableStatement(statement)) {
    return statement.declarationList.declarations.flatMap(({ name }) => [...collectUses(name)])
  }
  return statement.name ? [statement.name.text] : []
}

function parseDeclarations(source) {
  const file = ts.createSourceFile(
    'story.tsx',
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  )
  return new Map(
    file.statements.flatMap((statement) => {
      if (ts.isImportDeclaration(statement)) return declareImports(statement)
      if (ts.isExportDeclaration(statement)) return declareExports(statement)
      const declaration = {
        text: normalize(statement, file),
        doc: ts
          .getJSDocCommentsAndTags(statement)
          .map((doc) => doc.getText(file))
          .join('\n'),
        uses: collectUses(statement),
      }
      return namesOf(statement).map((name) => [name, declaration])
    })
  )
}

/** Story のファイルの前後を比べる。import 元だけの違いは、部品を移しただけのことが多いので、更新とは分けて isRelinked で返す。Story が使う値やヘルパー、全 Story に掛かる meta が変わったときも、更新とみなす */
export function compareStoryExports(before, after) {
  const previous = parseDeclarations(before)
  const current = parseDeclarations(after)

  const isChanged = (name, visited = new Set()) => {
    const declaration = current.get(name)
    if (!declaration || visited.has(name)) return false
    visited.add(name)
    if (declaration.text !== previous.get(name)?.text) return true
    return [...declaration.uses].some((used) => isChanged(used, visited))
  }
  // Story と meta の JSDoc だけが、カタログに説明として出る
  const isDocChanged = (name) => current.get(name)?.doc !== previous.get(name)?.doc
  const isMetaChanged =
    isChanged('default') || [...(current.get('default')?.uses ?? [])].some(isDocChanged)
  return {
    isAdded: (name) => !previous.has(name),
    isRelinked: [...current].some(
      ([name, { from }]) => from && previous.get(name)?.from && previous.get(name).from !== from
    ),
    isUpdated: (name) => isMetaChanged || isDocChanged(name) || isChanged(name),
  }
}
