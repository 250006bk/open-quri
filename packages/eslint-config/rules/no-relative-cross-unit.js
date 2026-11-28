import path from 'node:path'

// 層をまたぐ import を @/ で書かせ、層の制約（no-restricted-imports）が文字列で判定できるようにする
export default {
  meta: {
    type: 'problem',
    docs: {
      description: 'Require the @/ alias for relative imports that leave the current layer or unit',
    },
    messages: {
      crossUnit:
        "'{{source}}' leaves '{{from}}' for '{{to}}'. Write it with the @/ alias so the layer rules can check it.",
    },
    schema: [
      {
        type: 'object',
        properties: {
          root: { type: 'string' },
          nested: { type: 'array', items: { type: 'string' } },
        },
        required: ['root'],
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const { root: rootOption, nested = [] } = context.options[0]
    const root = path.resolve(context.cwd, rootOption)
    // features/<name> のように、層の中をさらに分けて扱う単位
    const unitOf = (file) => {
      const relative = path.relative(root, file)
      if (relative.startsWith('..') || path.isAbsolute(relative)) return null
      const parts = relative.split(path.sep)
      if (parts.length === 1) return ''
      return nested.includes(parts[0]) && parts.length > 2 ? `${parts[0]}/${parts[1]}` : parts[0]
    }
    const from = unitOf(context.filename)
    if (!from) return {}

    const check = (node) => {
      const source = node?.value
      if (typeof source !== 'string' || !source.startsWith('.')) return
      const to = unitOf(path.resolve(path.dirname(context.filename), source))
      if (to !== null && to !== from) {
        context.report({ node, messageId: 'crossUnit', data: { source, from, to } })
      }
    }
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
    }
  },
}
