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
        const scrollport = formula.closest('.katex-display') ?? formula.querySelector('.katex-html')
        const box = scrollport.getBoundingClientRect()
        const visible = formula.querySelector('.katex-html')
        const glyphs = [...visible.querySelectorAll('span')]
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
          glyphTop: Math.min(...glyphs.map((rect) => rect.top)),
          glyphBottom: Math.max(...glyphs.map((rect) => rect.bottom)),
          display: Boolean(formula.closest('.katex-display')),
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
    assert.equal(result.formulas.length, 4, '短い式・長い分数・背の高い式・ブロック数式を描画する')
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
    for (const formula of result.formulas) {
      assert(formula.right <= result.bubbleRight + 1, `${width}px: 数式が本文からはみ出した`)
      if (!formula.display)
        assert(
          formula.glyphTop >= formula.top - 1 && formula.glyphBottom <= formula.bottom + 1,
          `${width}px: インライン数式の上下が欠けた`
        )
      if (formula.scrollWidth > formula.clientWidth + 1)
        assert(formula.scrolled > 0, `${width}px: 長い数式を横スクロールできない`)
    }
    if (width < 400)
      assert(result.formulas[1].scrolled > 0, `${width}px: 長いインライン分数の末尾へ移動できない`)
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
