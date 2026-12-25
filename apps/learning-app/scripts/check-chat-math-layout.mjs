import assert from 'node:assert/strict'
import path from 'node:path'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const appRoot = fileURLToPath(new URL('..', import.meta.url))
const server = await createServer({
  configFile: path.join(appRoot, 'vite.config.ts'),
  root: appRoot,
  server: { host: '127.0.0.1', port: 0 },
})
let browser
const launchBrowser = () =>
  chromium.launch(
    process.env.CHROMIUM_EXECUTABLE_PATH
      ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH }
      : {}
  )
const errors = []
const results = []
try {
  browser = await launchBrowser()
  await server.listen()
  const baseUrl = server.resolvedUrls.local[0]
  const page = await browser.newPage()
  page.on('pageerror', (error) => errors.push(error.message))
  for (const width of [320, 375, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto(`${baseUrl}scripts/fixtures/chat-math.html`, {
      waitUntil: 'domcontentloaded',
      timeout: 90_000,
    })
    await page.locator('.katex-display').waitFor({ timeout: 90_000 })
    await page.evaluate(() => document.fonts.ready)
    const result = await page.evaluate(() => {
      const bubble = document.querySelector('[data-slot="chat-message-bubble"]')
      const shortFormula = bubble.querySelector('.katex')
      const baselineProbe = document.createElement('span')
      baselineProbe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'
      shortFormula.after(baselineProbe)
      const strut = shortFormula.querySelector('.katex-html > .base > .strut')
      const textBaseline = baselineProbe.getBoundingClientRect().top
      const formulaBaseline =
        strut.getBoundingClientRect().bottom +
        Number.parseFloat(getComputedStyle(strut).verticalAlign)
      baselineProbe.remove()
      const formulas = [...bubble.querySelectorAll('.katex')].map((formula) => {
        const displayFormula = formula.closest('.katex-display')
        const visible = formula.querySelector('.katex-html')
        // 横スクロールする箱。インライン数式は、baseline-source があるブラウザでは .base ごと、
        // ないブラウザでは .katex-html 全体
        let boxes
        if (displayFormula) {
          boxes = [displayFormula]
        } else if (getComputedStyle(visible).overflowX === 'visible') {
          boxes = [...visible.querySelectorAll(':scope > .base')]
        } else {
          boxes = [visible]
        }
        const scrollports = boxes.map((scrollport) => {
          const box = scrollport.getBoundingClientRect()
          const glyphs = [...scrollport.querySelectorAll('span')]
            .filter((span) => span.childElementCount === 0 && span.textContent.trim())
            .map((span) => span.getBoundingClientRect())
          scrollport.scrollLeft = scrollport.scrollWidth
          const scrolled = scrollport.scrollLeft
          scrollport.scrollLeft = 0
          return {
            right: box.right,
            width: box.width,
            scrollWidth: scrollport.scrollWidth,
            clientWidth: scrollport.clientWidth,
            scrolled,
            top: box.top,
            bottom: box.bottom,
            // 空白だけの箱には、欠けを調べる文字がない
            glyphTop: glyphs.length ? Math.min(...glyphs.map((rect) => rect.top)) : null,
            glyphBottom: glyphs.length ? Math.max(...glyphs.map((rect) => rect.bottom)) : null,
            // 数式の中を横スクロールさせる箱だけが、数式の上下を切り落としうる
            clips: getComputedStyle(scrollport).overflowX !== 'visible',
          }
        })
        return {
          scrollports,
          display: Boolean(displayFormula),
          // 行の途中で折り返した数式は、行ごとに箱が分かれる
          lineBoxes: visible.getClientRects().length,
        }
      })
      return {
        width: innerWidth,
        pageWidth: document.documentElement.scrollWidth,
        bubbleRight: bubble.getBoundingClientRect().right,
        shortFormulaBaselineOffset: formulaBaseline - textBaseline,
        formulas,
      }
    })
    results.push(result)
    if (process.env.MATH_LAYOUT_EVIDENCE_DIR) {
      await mkdir(process.env.MATH_LAYOUT_EVIDENCE_DIR, { recursive: true })
      await page.screenshot({
        path: `${process.env.MATH_LAYOUT_EVIDENCE_DIR}/math-${width}.png`,
        fullPage: true,
      })
      await writeFile(
        `${process.env.MATH_LAYOUT_EVIDENCE_DIR}/measurements.json`,
        JSON.stringify(results, null, 2)
      )
    }
    assert.equal(
      result.formulas.length,
      7,
      '短い式・長い分数・背の高い式・等号の後ろが長い式・ブロック数式・添字で終わる式・折り返せる式を描画する'
    )
    assert.equal(
      result.formulas.filter((formula) => formula.display).length,
      1,
      'ブロック数式を描画する'
    )
    assert(
      Math.abs(result.shortFormulaBaselineOffset) <= 1,
      `${width}px: 短いインライン数式の基準線が本文からずれた`
    )
    assert(result.pageWidth <= width + 1, `${width}px: ページが横にはみ出した`)
    // 折り返せない長い分数が本文の幅に収まらない幅
    const narrow = width < 400
    const scrollable = (port) => port.scrollWidth > port.clientWidth + 1
    for (const formula of result.formulas) {
      for (const port of formula.scrollports) {
        assert(port.right <= result.bubbleRight + 1, `${width}px: 数式が本文からはみ出した`)
        if (!formula.display && port.clips && port.glyphTop !== null)
          assert(
            port.glyphTop >= port.top - 1 && port.glyphBottom <= port.bottom + 1,
            `${width}px: インライン数式の上下が欠けた`
          )
        if (scrollable(port))
          assert(port.scrolled > 0, `${width}px: 長い数式を横スクロールできない`)
      }
    }
    // 狭い幅で収まらないのは、長い分数と、等号の後ろが長い式の分数の 2 個だけ。短い数式まで
    // 横スクロール可能だと、スクロールバーを常に表示する環境で数式の下にバーが出る
    assert.equal(
      result.formulas
        .filter((formula) => !formula.display)
        .flatMap((formula) => formula.scrollports)
        .filter(scrollable).length,
      narrow ? 2 : 0,
      `${width}px: 横スクロール可能なインライン数式の個数が想定と違う`
    )
    if (narrow) {
      assert(
        result.formulas[1].scrollports.some((port) => port.scrolled > 0),
        `${width}px: 長いインライン分数の末尾へ移動できない`
      )
      assert(
        result.formulas[3].scrollports.some(
          (port) => scrollable(port) && port.scrolled >= port.scrollWidth - port.clientWidth - 1
        ),
        `${width}px: 等号の後ろが長いインライン数式の末尾へ移動できない`
      )
      // 演算子で折り返せる数式を 1 つの箱にすると、丸ごと次の行へ送られて段落が間延びする
      assert(
        result.formulas.at(-1).lineBoxes > 1,
        `${width}px: 折り返せるインライン数式が行の途中で折り返さない`
      )
    }
  }
  assert.deepEqual(errors, [], 'ブラウザに実行時エラーがない')
  console.log(JSON.stringify(results, null, 2))
} finally {
  try {
    await browser?.close()
  } finally {
    await server.close()
  }
}
