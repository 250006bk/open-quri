/** 関数のグラフの式を計算する。モデルが書いた文字列を実行しないよう、eval や Function は使わない。 */
type Expression = (x: number) => number

const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  exp: Math.exp,
  log: Math.log,
  sqrt: Math.sqrt,
  abs: Math.abs,
  tanh: Math.tanh,
  min: Math.min,
  max: Math.max,
}

/** 引数を 2 つ取る関数。ほかは 1 つ。log(x, 10) のような余分な引数を黙って捨てないため。 */
const TWO_ARGUMENT_FUNCTIONS = new Set(['min', 'max'])

const CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E }

/** 数（1、1.5、.5、1e-3）、名前（x、sin、pi）、演算子。 */
const NUMBER = String.raw`(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?`
const NAME = '[a-z]+'
const OPERATOR = String.raw`\*\*|[-+*/^(),]`
const TOKEN = new RegExp(String.raw`\s*(${NUMBER}|${NAME}|${OPERATOR})`, 'iy')

function tokenize(source: string): string[] | null {
  const tokens: string[] = []
  TOKEN.lastIndex = 0
  while (TOKEN.lastIndex < source.length) {
    const start = TOKEN.lastIndex
    const match = TOKEN.exec(source)
    if (!match) {
      return source.slice(start).trim() === '' ? tokens : null
    }
    tokens.push(match[1] === '**' ? '^' : match[1])
  }
  return tokens
}

class ParseError extends Error {}

/** 優先順位の低い順に、加減 → 乗除 → 単項の符号 → べき乗 → 括弧・数・x・関数 と読む。 */
function parse(tokens: string[]): Expression {
  let position = 0
  const peek = () => tokens[position]
  const next = () => tokens[position++]
  const expect = (token: string) => {
    if (next() !== token) throw new ParseError(token)
  }

  function primary(): Expression {
    const token = next()
    if (token === undefined) throw new ParseError('end')
    if (token === '(') {
      const inner = additive()
      expect(')')
      return inner
    }
    if (/^[\d.]/.test(token)) {
      const value = Number(token)
      return () => value
    }
    if (token === 'x') return (x) => x
    if (Object.hasOwn(CONSTANTS, token)) {
      const value = CONSTANTS[token]
      return () => value
    }
    if (Object.hasOwn(FUNCTIONS, token)) {
      const fn = FUNCTIONS[token]
      expect('(')
      const args = [additive()]
      while (peek() === ',') {
        next()
        args.push(additive())
      }
      expect(')')
      if (args.length !== (TWO_ARGUMENT_FUNCTIONS.has(token) ? 2 : 1)) throw new ParseError(token)
      return (x) => fn(...args.map((arg) => arg(x)))
    }
    throw new ParseError(token)
  }

  function power(): Expression {
    const base = primary()
    if (peek() !== '^') return base
    next()
    const exponent = unary()
    return (x) => base(x) ** exponent(x)
  }

  function unary(): Expression {
    if (peek() === '-') {
      next()
      const operand = unary()
      return (x) => -operand(x)
    }
    if (peek() === '+') {
      next()
      return unary()
    }
    return power()
  }

  function multiplicative(): Expression {
    let left = unary()
    while (peek() === '*' || peek() === '/') {
      const operator = next()
      const l = left
      const r = unary()
      left = operator === '*' ? (x) => l(x) * r(x) : (x) => l(x) / r(x)
    }
    return left
  }

  function additive(): Expression {
    let left = multiplicative()
    while (peek() === '+' || peek() === '-') {
      const operator = next()
      const l = left
      const r = multiplicative()
      left = operator === '+' ? (x) => l(x) + r(x) : (x) => l(x) - r(x)
    }
    return left
  }

  const expression = additive()
  if (position < tokens.length) throw new ParseError(tokens[position])
  return expression
}

/** 式を計算できる関数にする。決めた記号と関数以外を含むときは null を返す。 */
export function compileExpression(source: string): Expression | null {
  const tokens = tokenize(source)
  if (!tokens || tokens.length === 0) return null
  try {
    return parse(tokens)
  } catch (error) {
    if (error instanceof ParseError) return null
    throw error
  }
}
