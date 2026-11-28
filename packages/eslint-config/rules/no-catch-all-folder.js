import path from 'node:path'

// 中身を言わない名前のフォルダには、行き場のないものが集まる
const CATCH_ALL = new Set(['shared', '_shared', 'common', 'misc', 'helpers'])

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Disallow catch-all folder names such as shared, common, misc and helpers',
    },
    messages: {
      catchAll:
        "Folder '{{name}}' says nothing about what it holds. Put the code in the feature that owns it, or in lib when it depends on no feature.",
    },
    schema: [
      {
        type: 'object',
        properties: { allow: { type: 'array', items: { type: 'string' } } },
        additionalProperties: false,
      },
    ],
  },
  create(context) {
    const allow = context.options[0]?.allow ?? []
    const relative = path.relative(context.cwd, context.filename).split(path.sep).join('/')
    const location = `/${relative}`
    if (allow.some((folder) => location.includes(`/${folder}/`))) return {}
    const name = path
      .dirname(relative)
      .split('/')
      .find((segment) => CATCH_ALL.has(segment))
    if (!name) return {}
    return {
      Program(node) {
        context.report({ node, messageId: 'catchAll', data: { name } })
      },
    }
  },
}
