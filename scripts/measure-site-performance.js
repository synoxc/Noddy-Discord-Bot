import fs from 'node:fs/promises'
import path from 'node:path'
import puppeteer from 'puppeteer'

const baseUrl = process.env.SITE_URL || 'http://127.0.0.1:3000'
const outputFile = path.resolve('runtime/site-audit/performance.json')
const browser = await puppeteer.launch({ headless: true })

try {
  const page = await browser.newPage()
  await page.setCacheEnabled(false)
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 })

  const failedRequests = []
  page.on('requestfailed', request => {
    failedRequests.push({ url: request.url(), reason: request.failure()?.errorText || 'unknown' })
  })

  const response = await page.goto(`${baseUrl}/#inicio`, { waitUntil: 'networkidle0', timeout: 30_000 })
  await page.waitForSelector('.hero', { visible: true })

  const result = await page.evaluate(() => {
    const resources = performance.getEntriesByType('resource').map(entry => ({
      url: entry.name,
      type: entry.initiatorType,
      transferBytes: entry.transferSize,
      encodedBytes: entry.encodedBodySize,
      decodedBytes: entry.decodedBodySize,
    }))
    const images = [...document.images].map(image => ({
      src: image.currentSrc || image.src,
      loaded: image.complete && image.naturalWidth > 0,
      deferred: image.loading === 'lazy' && !image.complete,
      broken: image.complete && image.naturalWidth === 0,
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
    }))
    const sum = (items, key) => items.reduce((total, item) => total + item[key], 0)
    return {
      title: document.title,
      domNodes: document.querySelectorAll('*').length,
      resources: resources.length,
      transferredBytes: sum(resources, 'transferBytes'),
      encodedBytes: sum(resources, 'encodedBytes'),
      decodedBytes: sum(resources, 'decodedBytes'),
      imageTransferredBytes: sum(resources.filter(item => item.type === 'img'), 'transferBytes'),
      images,
      deferredImages: images.filter(image => image.deferred),
      brokenImages: images.filter(image => image.broken),
      resourceList: resources,
    }
  })

  const report = {
    measuredAt: new Date().toISOString(),
    url: `${baseUrl}/#inicio`,
    status: response?.status() || null,
    failedRequests,
    ...result,
  }

  await fs.mkdir(path.dirname(outputFile), { recursive: true })
  await fs.writeFile(outputFile, `${JSON.stringify(report, null, 2)}\n`, 'utf8')
  console.log(JSON.stringify(report, null, 2))
} finally {
  await browser.close()
}
