async page => {
  const variants = [
    {
      name: 'cinematic',
      action: '[data-cine-toggle]',
      active: '.concept-cinematic[data-signal]',
    },
    {
      name: 'playground',
      action: '[data-tool="tickets"]',
      active: '[data-tool="tickets"][data-active]',
    },
    {
      name: 'atelier',
      action: '[data-system="moderation"]',
      active: '[data-system="moderation"][data-active]',
    },
  ]
  const viewports = [
    { width: 320, height: 720 },
    { width: 375, height: 812 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
  ]
  const results = []
  const currentUrl = page.url()
  const baseUrl = currentUrl.startsWith('http')
    ? new URL(currentUrl).origin
    : 'http://127.0.0.1:4310'

  for (const viewport of viewports) {
    await page.setViewportSize(viewport)

    for (let index = 0; index < variants.length; index += 1) {
      const variant = variants[index]
      await page.goto(`${baseUrl}/?v=${index + 1}&mobile-scroll-check=1`, {
        waitUntil: 'networkidle',
        timeout: 30_000,
      })
      await page.waitForSelector(`[data-concept="${variant.name}"]`, { state: 'visible' })

      const before = await page.evaluate(() => ({
        scrollY,
        viewportHeight: innerHeight,
        scrollHeight: document.documentElement.scrollHeight,
        maxScroll: document.documentElement.scrollHeight - innerHeight,
        horizontalOverflow: document.documentElement.scrollWidth - innerWidth,
        brokenImages: [...document.images].filter(image => !image.complete || image.naturalWidth === 0).length,
      }))

      await page.mouse.move(Math.floor(viewport.width / 2), Math.floor(viewport.height / 2))
      await page.mouse.wheel(0, 600)
      await page.waitForTimeout(120)

      if (viewport.width === 390) {
        await page.screenshot({
          path: `output/playwright/art-direction-prototypes/${variant.name}-mobile-scrolled.png`,
          type: 'png',
        })
      }

      const after = await page.evaluate(() => ({ scrollY }))
      await page.locator(variant.action).click()
      const interactionWorked = await page.locator(variant.active).count() === 1
      results.push({ variant: variant.name, viewport, before, after, interactionWorked })
    }
  }

  const failures = results.filter(result =>
    result.before.maxScroll < 180
    || result.after.scrollY < 120
    || result.before.horizontalOverflow > 0
    || result.before.brokenImages > 0
    || !result.interactionWorked
  )

  if (failures.length) {
    throw new Error(`Mobile scroll validation failed: ${JSON.stringify(failures)}`)
  }

  return results
}
