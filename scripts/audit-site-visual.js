import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'
import { createWebApp } from '../src/web/server.js'

const cycle = process.argv[2] || 'cycle-local'
const widths = [375, 768, 1280]
const routes = ['inicio', 'comandos', 'daily', 'week', 'sonhos', 'seguranca', 'dashboard']
const outputDir = path.resolve('output', 'site-audit', cycle)

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server))
  })
}

function close(server) {
  return new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
}

const app = createWebApp()
const server = await listen(app)
const { port } = server.address()
const baseUrl = `http://127.0.0.1:${port}`
const browser = await puppeteer.launch({ headless: true })
const results = []

try {
  await fs.mkdir(outputDir, { recursive: true })

  for (const width of widths) {
    for (const route of routes) {
      const page = await browser.newPage()
      const errors = []
      const failedRequests = []

      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text())
      })
      page.on('pageerror', (error) => errors.push(error.message))
      page.on('requestfailed', (request) => failedRequests.push(`${request.url()} :: ${request.failure()?.errorText || 'falhou'}`))

      await page.setViewport({ width, height: width === 375 ? 812 : 900, deviceScaleFactor: 1 })
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }])
      await page.goto(`${baseUrl}/#${route}`, { waitUntil: 'networkidle0' })
      await page.evaluate(() => document.fonts?.ready)
      await new Promise((resolve) => setTimeout(resolve, 450))
      await page.evaluate(() => document.querySelectorAll('.scene-entrance').forEach((element) => element.classList.add('scene-visible')))
      await new Promise((resolve) => setTimeout(resolve, 750))

      const metrics = await page.evaluate(() => {
        const visibleLeafText = [...document.querySelectorAll('body *')].filter((element) => {
          if (element.children.length || !element.textContent.trim()) return false
          const rect = element.getBoundingClientRect()
          const style = getComputedStyle(element)
          return rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden' && style.display !== 'none'
        })
        const smallest = visibleLeafText
          .map((element) => ({
            size: Number.parseFloat(getComputedStyle(element).fontSize),
            text: element.textContent.trim().slice(0, 60),
          }))
          .sort((a, b) => a.size - b.size)

        return {
          title: document.title,
          h1Count: document.querySelectorAll('h1').length,
          overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
          height: document.documentElement.scrollHeight,
          smallestText: smallest[0] || null,
          brokenImages: [...document.images]
            .filter((image) => image.complete && image.naturalWidth === 0)
            .map((image) => image.getAttribute('src')),
        }
      })

      const filename = `${route}-${width}.jpg`
      await page.screenshot({
        path: path.join(outputDir, filename),
        type: 'jpeg',
        quality: 82,
        fullPage: true,
      })

      results.push({ route, width, screenshot: filename, errors, failedRequests, ...metrics })
      await page.close()
    }
  }

  await fs.writeFile(path.join(outputDir, 'audit.json'), `${JSON.stringify(results, null, 2)}\n`, 'utf8')
  console.log(`Auditoria visual criada em ${outputDir}`)
} finally {
  await browser.close()
  await close(server)
}
