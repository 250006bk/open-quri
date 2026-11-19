// ESLint 以外のツール向けの指示コメント。ESLint のものは getInlineConfigNodes() で判定する
const TOOL_DIRECTIVE =
  /^(?:\/\s*<reference\b|\s*@ts-(?:expect-error|ignore|nocheck|check)\b|\s*prettier-ignore\b)/

const SINGLE_LINE_BREAK = /^[^\S\n]*\r?\n[^\S\n]*$/

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description: 'Limit each comment block, including consecutive line comments, to one line',
    },
    messages: {
      multiline:
        'Keep each comment block to one line. Express anything longer through names, types, tests, or the PR description.',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context

    return {
      Program() {
        const eslintDirectives = new Set(sourceCode.getInlineConfigNodes())
        const comments = sourceCode
          .getAllComments()
          .filter(
            (comment) =>
              comment.type !== 'Shebang' &&
              !eslintDirectives.has(comment) &&
              !TOOL_DIRECTIVE.test(comment.value)
          )

        const blocks = []
        for (const comment of comments) {
          const block = blocks.at(-1)
          const previous = block?.at(-1)
          const between = previous && sourceCode.text.slice(previous.range[1], comment.range[0])
          if (previous && SINGLE_LINE_BREAK.test(between)) {
            block.push(comment)
          } else {
            blocks.push([comment])
          }
        }

        for (const block of blocks) {
          const start = block[0].loc.start
          const end = block.at(-1).loc.end
          if (end.line > start.line) {
            context.report({ loc: { start, end }, messageId: 'multiline' })
          }
        }
      },
    }
  },
}
