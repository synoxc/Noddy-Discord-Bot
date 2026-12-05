import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'

const baseUrl = process.env.NODDY_SITE_URL || 'http://127.0.0.1:3000'
const outputDir = path.resolve('runtime/site-audit')
const routes = ['inicio', 'comandos', 'daily', 'week', 'sonhos', 'seguranca', 'dashboard']
const viewports = [
  { name: 'desktop', width: 1440, height: 900, deviceScaleFactor: 1 },
  { name: 'laptop', width: 1024, height: 768, deviceScaleFactor: 1 },
  { name: 'tablet', width: 768, height: 1024, deviceScaleFactor: 1 },
  { name: 'mobile', width: 390, height: 844, deviceScaleFactor: 1 },
]

await fs.mkdir(outputDir, { recursive: true })
const browser = await puppeteer.launch({ headless: true })
const report = []

try {
  for (const viewport of viewports) {
    for (const route of routes) {
      const page = await browser.newPage()
      const errors = []
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(`console: ${message.text()}`)
      })
      page.on('pageerror', (error) => errors.push(`page: ${error.message}`))
      await page.setViewport(viewport)
      const response = await page.goto(`${baseUrl}/#${route}`, { waitUntil: 'networkidle0', timeout: 30_000 })
      await page.evaluate(async () => { await document.fonts.ready })

      const pageHeight = await page.evaluate(() => document.documentElement.scrollHeight)
      for (let y = 0; y < pageHeight; y += Math.max(500, viewport.height * 0.75)) {
        await page.evaluate((nextY) => window.scrollTo(0, nextY), y)
        await new Promise((resolve) => setTimeout(resolve, 90))
      }
      await page.evaluate(() => window.scrollTo(0, 0))
      await new Promise((resolve) => setTimeout(resolve, 200))

      const metrics = await page.evaluate(() => ({
        title: document.title,
        width: document.documentElement.scrollWidth,
        viewport: document.documentElement.clientWidth,
        height: document.documentElement.scrollHeight,
        brokenImages: [...document.images]
          .filter((image) => !image.complete || image.naturalWidth === 0)
          .map((image) => image.currentSrc || image.src),
        invisibleScenes: [...document.querySelectorAll('.scene-entrance')]
          .filter((element) => !element.classList.contains('scene-visible')).length,
        h1: document.querySelector('h1')?.textContent?.trim() || '',
      }))

      const screenshot = path.join(outputDir, `${route}-${viewport.name}.png`)
      await page.screenshot({ path: screenshot, fullPage: true })
      if (route === 'inicio') {
        await page.screenshot({ path: path.join(outputDir, `${route}-${viewport.name}-fold.png`) })
      }
      report.push({
        route,
        viewport: viewport.name,
        status: response?.status() || 0,
        overflow: Math.max(0, metrics.width - metrics.viewport),
        ...metrics,
        errors,
        screenshot,
      })
      await page.close()
    }
  }
} finally {
  await browser.close()
}

await fs.writeFile(path.join(outputDir, 'report.json'), `${JSON.stringify(report, null, 2)}\n`)
const failures = report.filter((entry) => entry.status >= 400 || entry.overflow || entry.brokenImages.length || entry.invisibleScenes || entry.errors.length)
console.log(`Site auditado: ${report.length} combinações, ${failures.length} com problemas.`)
for (const entry of failures) {
  console.log(JSON.stringify({ route: entry.route, viewport: entry.viewport, status: entry.status, overflow: entry.overflow, brokenImages: entry.brokenImages, invisibleScenes: entry.invisibleScenes, errors: entry.errors }))
}
process.exitCode = failures.length ? 1 : 0
