import assert from 'node:assert/strict'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer'
import { createWebApp } from '../src/web/server.js'

const WIDTHS = [375, 768, 1280]

function listen(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server))
  })
}

function close(server) {
  return new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())))
}

async function inspectLanding(page, url, width) {
  await page.setViewport({ width, height: 900, deviceScaleFactor: 1 })
  await page.goto(`${url}/#inicio`, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts?.ready)

  return page.evaluate(() => {
    const rect = (selector) => {
      const value = document.querySelector(selector)?.getBoundingClientRect()
      return value ? { top: value.top, bottom: value.bottom, width: value.width, height: value.height } : null
    }
    const style = (selector) => getComputedStyle(document.querySelector(selector))
    const visibleText = [...document.querySelectorAll('body *')].filter((element) => {
      if (element.children.length || !element.textContent.trim()) return false
      const bounds = element.getBoundingClientRect()
      const computed = getComputedStyle(element)
      return bounds.width > 0 && bounds.height > 0 && computed.visibility !== 'hidden'
    })
    const targets = [...document.querySelectorAll('a[href], button, input')]
      .map((element) => element.getBoundingClientRect())
      .filter((bounds) => bounds.width > 0 && bounds.height > 0)

    const body = style('body')
    const h1 = style('h1')
    const lead = style('.hero-lead')
    const command = style('.hero-demo code')
    const footerText = style('.site-footer > small')

    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      h1Count: document.querySelectorAll('h1').length,
      fonts: {
        body: body.fontFamily,
        heading: h1.fontFamily,
        command: command.fontFamily,
      },
      lead: {
        size: Number.parseFloat(lead.fontSize),
        lineHeight: Number.parseFloat(lead.lineHeight),
      },
      primary: rect('.hero-actions .button-primary'),
      demo: rect('.hero-demo'),
      smallestText: Math.min(...visibleText.map((element) => Number.parseFloat(getComputedStyle(element).fontSize))),
      smallestTarget: Math.min(...targets.map((bounds) => Math.min(bounds.width, bounds.height))),
      footerTextColor: footerText.color,
      footerBackground: getComputedStyle(document.querySelector('.site-footer')).backgroundColor,
      commandText: document.querySelector('.hero-demo code')?.textContent.trim(),
      heroText: document.querySelector('.hero-demo')?.textContent.replace(/\s+/g, ' ').trim(),
      labAction: (() => {
        const button = document.querySelector('.lab-panel > button')
        const arrow = button?.querySelector('svg')
        if (!button || !arrow) return null
        const buttonBounds = button.getBoundingClientRect()
        const arrowBounds = arrow.getBoundingClientRect()
        return {
          display: getComputedStyle(button).display,
          whiteSpace: getComputedStyle(button).whiteSpace,
          centreDelta: Math.abs((buttonBounds.top + buttonBounds.height / 2) - (arrowBounds.top + arrowBounds.height / 2)),
        }
      })(),
    }
  })
}

function luminance(rgb) {
  const channels = rgb.match(/[\d.]+/g).slice(0, 3).map((value) => Number(value) / 255)
    .map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
  return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2]
}

function contrast(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((a, b) => b - a)
  return (values[0] + 0.05) / (values[1] + 0.05)
}

async function inspectPrototype(page, file) {
  await page.setViewport({ width: 375, height: 812, deviceScaleFactor: 1 })
  await page.goto(pathToFileURL(file).href, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts?.ready)
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await new Promise((resolve) => setTimeout(resolve, 250))
  return page.evaluate(() => {
    const text = [...document.querySelectorAll('body *')].filter((element) => {
      if (element.children.length || !element.textContent.trim()) return false
      const rect = element.getBoundingClientRect()
      return rect.width > 0 && rect.height > 0
    })
    const fonts = new Set(text.map((element) => getComputedStyle(element).fontFamily.split(',')[0].replaceAll('"', '').trim()))
    const sizes = text.map((element) => ({
      size: Number.parseFloat(getComputedStyle(element).fontSize),
      tag: element.tagName,
      className: element.className,
      text: element.textContent.trim().slice(0, 48),
    })).sort((a, b) => a.size - b.size)
    return {
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      smallestText: sizes[0]?.size ?? Infinity,
      smallestExamples: sizes.slice(0, 5),
      fonts: [...fonts],
      brokenImages: [...document.images].filter((image) => !image.complete || image.naturalWidth === 0).map((image) => image.getAttribute('src')),
    }
  })
}

async function run() {
  const app = createWebApp()
  const server = await listen(app)
  const { port } = server.address()
  const url = `http://127.0.0.1:${port}`
  const browser = await puppeteer.launch({ headless: true })

  try {
    const page = await browser.newPage()
    for (const width of WIDTHS) {
      const result = await inspectLanding(page, url, width)
      assert.ok(result.overflow <= 1, `${width}px: não deve existir overflow horizontal`)
      assert.equal(result.h1Count, 1, `${width}px: deve existir exatamente um H1`)
      assert.match(result.fonts.body, /Inter/i, `${width}px: texto deve usar Inter`)
      assert.match(result.fonts.heading, /Sora/i, `${width}px: títulos devem usar Sora`)
      assert.match(result.fonts.command, /JetBrains Mono/i, `${width}px: comandos devem usar JetBrains Mono`)
      assert.ok(result.lead.size >= 16 && result.lead.size <= 18, `${width}px: texto corrido deve ter 16–18px`)
      assert.ok(result.lead.lineHeight / result.lead.size >= 1.59, `${width}px: texto corrido deve usar line-height 1.6`)
      assert.ok(result.smallestText >= 12, `${width}px: nenhum texto visível deve ficar abaixo de 12px`)
      assert.ok(result.smallestTarget >= 24, `${width}px: controlos visíveis devem ter pelo menos 24px`)
      assert.ok(contrast(result.footerTextColor, result.footerBackground) >= 4.5, `${width}px: texto do rodapé deve cumprir WCAG AA`)
      assert.equal(result.commandText, '/noddy', `${width}px: a demonstração deve usar o comando oficial /noddy`)
      assert.doesNotMatch(result.heroText, /Synoxc|3 coisas|12 mensagens|2 tickets|1 criador/i, `${width}px: a demonstração não deve fingir dados de um servidor`)
      assert.match(result.labAction?.display || '', /flex/, `${width}px: a ação do painel deve manter texto e seta na mesma linha`)
      assert.equal(result.labAction?.whiteSpace, 'nowrap', `${width}px: a ação do painel não deve partir a seta`)
      assert.ok(result.labAction?.centreDelta <= 1, `${width}px: a seta deve ficar centrada com o texto`)

      if (width === 375) {
        assert.ok(result.primary.bottom <= 900, '375px: CTA principal deve estar no primeiro ecrã')
        assert.ok(result.primary.bottom < result.demo.top, '375px: CTA principal deve aparecer antes da demonstração')
      }
    }

    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
    await page.goto(`${url}/#inicio`, { waitUntil: 'networkidle0' })
    const longAnimations = await page.evaluate(() => document.getAnimations()
      .filter((animation) => Number(animation.effect?.getTiming().duration || 0) > 20).length)
    assert.equal(longAnimations, 0, 'movimento reduzido deve remover animações decorativas longas')

    await page.setViewport({ width: 1280, height: 900, deviceScaleFactor: 1 })
    await page.goto(`${url}/#inicio`, { waitUntil: 'networkidle0' })
    await page.focus('[data-lab="resumo"]')
    await page.keyboard.press('ArrowRight')
    await new Promise((resolve) => setTimeout(resolve, 220))
    const tabs = await page.evaluate(() => ({
      active: document.activeElement?.getAttribute('data-lab'),
      selected: document.querySelector('[data-lab="moderacao"]')?.getAttribute('aria-selected'),
      panelLabel: document.querySelector('#lab-panel')?.getAttribute('aria-labelledby'),
    }))
    assert.equal(tabs.active, 'moderacao', 'seta direita deve mover o foco para o separador seguinte')
    assert.equal(tabs.selected, 'true', 'seta direita deve selecionar o separador seguinte')
    assert.equal(tabs.panelLabel, 'lab-tab-moderacao', 'painel deve ser identificado pelo separador ativo')

    await page.setViewport({ width: 375, height: 900, deviceScaleFactor: 1 })
    await page.goto(`${url}/#inicio`, { waitUntil: 'networkidle0' })
    await page.click('.menu-toggle')
    await page.focus('#mobile-menu .mobile-add')
    await page.keyboard.press('Tab')
    const wrappedForward = await page.evaluate(() => document.activeElement === document.querySelector('#mobile-menu a'))
    assert.equal(wrappedForward, true, 'menu móvel deve prender o foco ao avançar depois do último link')
    await page.keyboard.down('Shift')
    await page.keyboard.press('Tab')
    await page.keyboard.up('Shift')
    const wrappedBackward = await page.evaluate(() => document.activeElement === document.querySelector('#mobile-menu .mobile-add'))
    assert.equal(wrappedBackward, true, 'menu móvel deve prender o foco ao recuar antes do primeiro link')
    await page.keyboard.press('Escape')
    const menuClosed = await page.evaluate(() => ({
      hidden: document.querySelector('#mobile-menu').hidden,
      returned: document.activeElement === document.querySelector('.menu-toggle'),
    }))
    assert.deepEqual(menuClosed, { hidden: true, returned: true }, 'Escape deve fechar o menu e devolver o foco')

    await page.goto(`${url}/#comandos`, { waitUntil: 'networkidle0' })
    assert.match(await page.title(), /Comandos.*Noddy/i, 'cada rota deve ter um título de navegador específico')
    const initialFilterState = await page.$eval('[data-category="Todos"]', (button) => button.getAttribute('aria-pressed'))
    assert.equal(initialFilterState, 'true', 'o filtro inicial deve anunciar o estado selecionado')
    await page.click('[data-category="Segurança"]')
    const changedFilterState = await page.evaluate(() => ({
      all: document.querySelector('[data-category="Todos"]')?.getAttribute('aria-pressed'),
      security: document.querySelector('[data-category="Segurança"]')?.getAttribute('aria-pressed'),
    }))
    assert.deepEqual(changedFilterState, { all: 'false', security: 'true' }, 'a mudança de filtro deve atualizar o estado acessível')

    await page.goto(`${url}/#seguranca`, { waitUntil: 'networkidle0' })
    const safetyIntro = await page.evaluate(() => {
      const lead = document.querySelector('.intro-safety > span:not(.intro-wire)')
      const intro = document.querySelector('.intro-safety')
      return {
        foreground: getComputedStyle(lead).color,
        background: getComputedStyle(intro).backgroundColor,
        decorativeDotDisplay: getComputedStyle(document.querySelector('.intro-wire i')).display,
      }
    })
    assert.ok(contrast(safetyIntro.foreground, safetyIntro.background) >= 4.5, 'o texto das introduções escuras deve cumprir WCAG AA')
    assert.equal(safetyIntro.decorativeDotDisplay, 'none', 'os pontos decorativos não devem atravessar o texto')

    await page.goto(`${url}/#week`, { waitUntil: 'networkidle0' })
    const week = await page.evaluate(() => ({
      text: document.querySelector('main')?.textContent.replace(/\s+/g, ' ').trim(),
      hasEmptyState: Boolean(document.querySelector('.week-empty-state')),
    }))
    assert.equal(week.hasEmptyState, true, 'Week sem servidor deve orientar a ligação em vez de inventar um relatório')
    assert.doesNotMatch(week.text, /32 membros|148h|06 novas|18 pessoas|24.?30 novembro/i, 'Week não deve apresentar estatísticas fictícias')

    await page.goto(`${url}/#sonhos`, { waitUntil: 'networkidle0' })
    const premiumText = await page.$eval('main', (element) => element.textContent.replace(/\s+/g, ' ').trim())
    assert.doesNotMatch(premiumText, /Comunidade Aurora|Configuração guardada/i, 'Premium não deve fingir um servidor ou uma configuração guardada')

    const prototypeRoot = path.resolve('art-direction-prototypes/claude')
    for (const name of ['cinematic.html', 'playground.html', 'atelier.html']) {
      const result = await inspectPrototype(page, path.join(prototypeRoot, name))
      assert.ok(result.overflow <= 1, `${name}: não deve existir overflow horizontal a 375px`)
      assert.ok(result.smallestText >= 12, `${name}: nenhum texto visível deve ficar abaixo de 12px (${JSON.stringify(result.smallestExamples)})`)
      assert.deepEqual(result.brokenImages, [], `${name}: todas as imagens devem carregar`)
      assert.ok(result.fonts.length <= 3, `${name}: deve usar duas famílias visuais e mono apenas para código`)
      assert.ok(!result.fonts.some((font) => /Instrument Serif|Archivo Black|Bricolage Grotesque|Fredoka|Manrope|DM Sans/i.test(font)), `${name}: não deve misturar as famílias antigas`)
    }

    console.log('✅ Contrato visual do site Noddy passou.')
  } finally {
    await browser.close()
    await close(server)
  }
}

run().catch((error) => {
  console.error('❌ Contrato visual do site Noddy falhou:', error.message)
  process.exit(1)
})
