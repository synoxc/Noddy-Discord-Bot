import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'

const baseUrl = process.env.PROTOTYPE_URL || 'http://127.0.0.1:4310'
const outputDir = path.resolve('output', 'playwright', 'art-direction-redesign')
const variants = ['cinematic', 'playground', 'atelier']
const viewports = [
  { label: 'desktop', width: 1440, height: 1000 },
  { label: 'tablet', width: 768, height: 1024 },
  { label: 'mobile', width: 390, height: 844 },
]

await fs.mkdir(outputDir, { recursive: true })
const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] })
const results = []

try {
  for (const viewport of viewports) {
    for (let index = 0; index < variants.length; index += 1) {
      const page = await browser.newPage()
      const errors = []
      page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', error => errors.push(error.message))

      await page.setViewport({ width: viewport.width, height: viewport.height, deviceScaleFactor: 1 })
      await page.goto(`${baseUrl}/?v=${index + 1}&redesign-check=1`, { waitUntil: 'networkidle0', timeout: 30_000 })
      await page.evaluate(() => document.fonts.ready)
      await page.waitForSelector(`[data-concept="${variants[index]}"]`)

      const before = await page.$eval('[data-story-title]', element => element.textContent)
      await page.click('[data-story-mode="support"]')
      const after = await page.$eval('[data-story-title]', element => element.textContent)
      await page.$eval('.story-final-figure', element => element.scrollIntoView({ block: 'center' }))
      await page.waitForFunction(() => [...document.images].every(image => image.complete), { timeout: 10_000 })

      const measurements = await page.evaluate(() => {
        const root = document.documentElement
        const boxes = [...document.querySelectorAll('.story-command-shell, .story-safety-list article')]
        return {
          horizontalOverflow: Math.max(0, root.scrollWidth - innerWidth),
          pageHeight: root.scrollHeight,
          brokenImages: [...document.images].filter(image => !image.complete || image.naturalWidth === 0).length,
          storySections: document.querySelectorAll('.product-story > section').length,
          roundedSurfaces: boxes.filter(element => Number.parseFloat(getComputedStyle(element).borderRadius) >= 12).length,
        }
      })

      if (viewport.label !== 'tablet') {
        for (const section of ['intro', 'systems', 'command', 'safety', 'final']) {
          const element = await page.$(`.story-${section}`)
          await element.screenshot({ path: path.join(outputDir, `${variants[index]}-${viewport.label}-${section}.png`) })
        }
      }

      results.push({
        variant: variants[index],
        viewport: viewport.label,
        size: `${viewport.width}x${viewport.height}`,
        interactionChanged: before !== after,
        errors,
        ...measurements,
      })
      await page.close()
    }
  }
} finally {
  await browser.close()
}

const failed = results.filter(result =>
  result.horizontalOverflow > 1 ||
  result.brokenImages > 0 ||
  result.storySections !== 5 ||
  !result.interactionChanged ||
  result.errors.length > 0,
)

console.table(results.map(({ errors, ...result }) => ({ ...result, errors: errors.length })))
if (failed.length) {
  console.error(JSON.stringify(failed, null, 2))
  process.exitCode = 1
}
