import { State } from '../app.js'

export const DISCORD_INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1173015093693403136&permissions=8&scope=bot%20applications.commands'

export function getLang() {
  try { return localStorage.getItem('noddy-lang') === 'en' ? 'en' : 'pt' } catch { return 'pt' }
}

window.setNodiLang = function (lang) {
  try { localStorage.setItem('noddy-lang', lang === 'en' ? 'en' : 'pt') } catch {}
  window.dispatchEvent(new HashChangeEvent('hashchange'))
}

export function getCurrentTheme() {
  return document.documentElement.classList.contains('light') ? 'light' : 'dark'
}

export function toggleTheme() {
  const next = getCurrentTheme() === 'dark' ? 'light' : 'dark'
  document.documentElement.classList.remove('dark', 'light')
  document.documentElement.classList.add(next)
  try { localStorage.setItem('xpk-theme', next) } catch {}
  updateThemeIcons()
}

export function updateThemeIcons() {
  const light = getCurrentTheme() === 'light'
  document.querySelectorAll('[data-theme-icon]').forEach((el) => {
    el.classList.toggle('hidden', (el.dataset.themeIcon === 'sun' && !light) || (el.dataset.themeIcon === 'moon' && light))
  })
}

window.toggleXpkTheme = toggleTheme
window.toggleMobileNav = function (forceClose = false) {
  const drawer = document.getElementById('mobile-nav-drawer')
  const button = document.getElementById('mobile-menu-toggle')
  if (!drawer) return
  const open = forceClose ? false : !drawer.classList.contains('is-open')
  drawer.classList.toggle('is-open', open)
  drawer.setAttribute('aria-hidden', String(!open))
  button?.setAttribute('aria-expanded', String(open))
}

export function renderHeader(activeRoute = 'landing') {
  const lang = getLang()
  const links = [
    ['landing', lang === 'en' ? 'Start' : 'Início'],
    ['features', lang === 'en' ? 'Universe' : 'Universo'],
    ['commands', lang === 'en' ? 'Commands' : 'Comandos'],
    ['premium', 'Premium'],
    ['docs', lang === 'en' ? 'Guide' : 'Guia'],
    ['support', lang === 'en' ? 'Community' : 'Comunidade'],
  ]
  const dashHref = State.authenticated ? '#dashboard' : '/api/auth/login'
  const linkMarkup = links.map(([id, label]) => `
    <a href="#${id}" class="nv-link ${activeRoute === id ? 'is-active' : ''}" ${activeRoute === id ? 'aria-current="page"' : ''}>${label}</a>
  `).join('')

  return `
    <header class="nv-header">
      <div class="nv-nav-shell">
        <a href="#landing" class="nv-brand" aria-label="Noddy — início">
          <span class="nv-brand-face"><img src="/img/emotes/happy.png" alt=""></span>
          <span class="nv-brand-copy"><strong>Noddy</strong><small>tudo num bot</small></span>
        </a>

        <nav class="nv-desktop-nav" aria-label="Navegação principal">${linkMarkup}</nav>

        <div class="nv-actions">
          <button type="button" class="nv-icon-button" onclick="window.toggleXpkTheme()" aria-label="Mudar tema">
            <i data-lucide="sun" data-theme-icon="sun" class="hidden"></i>
            <i data-lucide="moon" data-theme-icon="moon"></i>
          </button>
          <a href="${dashHref}" class="nv-dashboard-link"><i data-lucide="layout-dashboard"></i><span>Painel</span></a>
          <a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="nv-add-button" aria-label="Adicionar o Noddy ao Discord"><span>Adicionar</span><i data-lucide="plus" aria-hidden="true"></i></a>
          <button id="mobile-menu-toggle" type="button" class="nv-menu-button" onclick="window.toggleMobileNav()" aria-expanded="false" aria-label="Abrir menu"><i data-lucide="menu"></i></button>
        </div>
      </div>

      <div id="mobile-nav-drawer" class="nv-mobile-drawer" aria-hidden="true">
        <nav>${linkMarkup}</nav>
        <div class="nv-mobile-row">
          <button onclick="window.setNodiLang('pt')" class="${lang === 'pt' ? 'is-selected' : ''}">PT</button>
          <button onclick="window.setNodiLang('en')" class="${lang === 'en' ? 'is-selected' : ''}">EN</button>
          <a href="${dashHref}">Abrir painel <i data-lucide="layout-dashboard"></i></a>
        </div>
      </div>
    </header>
  `
}

export function renderFooter() {
  return `
    <footer class="nv-footer">
      <div class="nv-footer-character"><img src="/img/emotes/wave.png" alt="Noddy a acenar"></div>
      <div class="nv-footer-inner">
        <div class="nv-footer-intro">
          <a href="#landing" class="nv-footer-logo">Noddy<span>•</span></a>
          <h2>Um bot. Um painel.<br>Um servidor com vida.</h2>
          <p>Feito para comunidades que querem fazer mais sem encher o servidor de bots.</p>
        </div>
        <div class="nv-footer-links">
          <div><strong>Descobrir</strong><a href="#features">Universo</a><a href="#commands">Comandos</a><a href="#premium">Premium</a></div>
          <div><strong>Aprender</strong><a href="#docs">Guia</a><a href="#faq">Perguntas</a><a href="#support">Suporte</a></div>
          <div><strong>Legal</strong><a href="#terms">Termos</a><a href="#privacy">Privacidade</a></div>
        </div>
      </div>
      <div class="nv-footer-bottom"><span>© 2026 Noddy</span><span>Feito para o Discord, com personalidade.</span></div>
    </footer>
  `
}

export function initPageEffects() {
  updateThemeIcons()

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let aura = document.querySelector('.nv-cursor-aura')
  if (!reduced && window.matchMedia('(pointer:fine)').matches) {
    if (!aura) {
      aura = document.createElement('div')
      aura.className = 'nv-cursor-aura'
      aura.setAttribute('aria-hidden', 'true')
      document.body.appendChild(aura)
    }
    if (window.__nodiPointerHandler) window.removeEventListener('pointermove', window.__nodiPointerHandler)
    window.__nodiPointerHandler = (event) => {
      aura.style.setProperty('--cursor-x', `${event.clientX}px`)
      aura.style.setProperty('--cursor-y', `${event.clientY}px`)
      aura.classList.add('is-visible')
    }
    window.addEventListener('pointermove', window.__nodiPointerHandler, { passive: true })
  }

  const progress = document.getElementById('progress-indicator')
  const header = document.querySelector('.nv-header')
  const updateProgress = () => {
    const total = document.documentElement.scrollHeight - document.documentElement.clientHeight
    if (progress) progress.style.width = `${total > 0 ? Math.min(100, (window.scrollY / total) * 100) : 0}%`
    header?.classList.toggle('is-scrolled', window.scrollY > 24)
  }
  if (window.__noddyScrollHandler) window.removeEventListener('scroll', window.__noddyScrollHandler)
  window.__noddyScrollHandler = updateProgress
  window.addEventListener('scroll', updateProgress, { passive: true })
  updateProgress()

  const items = document.querySelectorAll('.nv-reveal, .reveal-section')
  if (reduced || !('IntersectionObserver' in window)) {
    items.forEach((item) => item.classList.add('is-visible'))
  } else {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return
        entry.target.classList.add('is-visible')
        observer.unobserve(entry.target)
      })
    }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' })
    items.forEach((item) => observer.observe(item))
  }

  document.querySelectorAll('[data-tilt]').forEach((card) => {
    if (reduced) return
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect()
      const rx = ((event.clientY - box.top) / box.height - 0.5) * -5
      const ry = ((event.clientX - box.left) / box.width - 0.5) * 5
      card.style.setProperty('--tilt-x', `${rx}deg`)
      card.style.setProperty('--tilt-y', `${ry}deg`)
    })
    card.addEventListener('pointerleave', () => {
      card.style.setProperty('--tilt-x', '0deg')
      card.style.setProperty('--tilt-y', '0deg')
    })
  })

  document.querySelectorAll('.ui-card, .ui-card-elevated, .nv-guide-card, .nv-world-card, .nv-story-card, .nv-universe-detail').forEach((card) => {
    card.classList.add('nv-pointer-card')
    if (reduced) return
    card.addEventListener('pointermove', (event) => {
      const box = card.getBoundingClientRect()
      card.style.setProperty('--spot-x', `${event.clientX - box.left}px`)
      card.style.setProperty('--spot-y', `${event.clientY - box.top}px`)
    }, { passive: true })
  })

  document.querySelectorAll('.btn-primary, .btn-discord, .btn-surface, .btn-secondary, .nv-button, .nv-add-button, .nv-dashboard-link').forEach((button) => {
    if (reduced || button.dataset.rippleReady) return
    button.dataset.rippleReady = 'true'
    button.addEventListener('pointerdown', (event) => {
      const box = button.getBoundingClientRect()
      const ripple = document.createElement('span')
      ripple.className = 'nv-click-ripple'
      ripple.style.left = `${event.clientX - box.left}px`
      ripple.style.top = `${event.clientY - box.top}px`
      button.appendChild(ripple)
      ripple.addEventListener('animationend', () => ripple.remove(), { once: true })
    })
  })

  if (reduced) return

  document.querySelectorAll('[data-magnetic]').forEach((button) => {
    button.addEventListener('pointermove', (event) => {
      const box = button.getBoundingClientRect()
      const x = (event.clientX - box.left - box.width / 2) * 0.12
      const y = (event.clientY - box.top - box.height / 2) * 0.12
      button.style.setProperty('--magnetic-x', `${x}px`)
      button.style.setProperty('--magnetic-y', `${y}px`)
    })
    button.addEventListener('pointerleave', () => {
      button.style.setProperty('--magnetic-x', '0px')
      button.style.setProperty('--magnetic-y', '0px')
    })
  })

  document.querySelectorAll('[data-parallax]').forEach((stage) => {
    const hero = stage.closest('.nv-hero')
    if (!hero) return
    hero.addEventListener('pointermove', (event) => {
      const box = hero.getBoundingClientRect()
      stage.style.setProperty('--parallax-x', `${((event.clientX - box.left) / box.width - 0.5) * 14}px`)
      stage.style.setProperty('--parallax-y', `${((event.clientY - box.top) / box.height - 0.5) * 12}px`)
    })
    hero.addEventListener('pointerleave', () => {
      stage.style.setProperty('--parallax-x', '0px')
      stage.style.setProperty('--parallax-y', '0px')
    })
  })
}
