/**
 * XPK OS — SPA Router & State Manager
 */
import { initPageEffects } from './components/layout.js'

export const State = {
  user: null,
  authenticated: false,
  csrfToken: null,
  guilds: [],
  selectedGuildId: null,
  activeTab: 'overview',
  authChecked: false,
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container')
  if (!container) return

  const icons = {
    success: 'check-circle-2',
    error: 'alert-triangle',
    info: 'info',
  }
  const colors = {
    success: 'border-[#22C55E]/40 text-[#22C55E] bg-[#12141C]/95',
    error: 'border-[#EF4444]/40 text-[#EF4444] bg-[#12141C]/95',
    info: 'border-[#2563EB]/40 text-[#2563EB] bg-[#12141C]/95',
  }

  const toast = document.createElement('div')
  toast.className = `flex items-center gap-3 px-4 py-3 rounded-[var(--radius-lg)] border backdrop-blur-xl shadow-2xl transition-all duration-300 pointer-events-auto transform translate-y-2 opacity-0 animate-slide-in ${colors[type] || colors.info}`
  toast.innerHTML = `
    <i data-lucide="${icons[type] || 'info'}" class="w-5 h-5 flex-shrink-0"></i>
    <span class="text-sm font-medium text-[var(--color-text)]">${message}</span>
  `

  container.appendChild(toast)
  if (window.lucide) window.lucide.createIcons()

  setTimeout(() => {
    toast.classList.remove('opacity-0', 'translate-y-2')
  }, 10)

  setTimeout(() => {
    toast.classList.add('opacity-0', 'translate-y-2')
    setTimeout(() => toast.remove(), 300)
  }, 4000)
}

export async function checkAuth() {
  try {
    const res = await fetch('/api/auth/me')
    const data = await res.json()
    if (data.authenticated && data.user) {
      State.authenticated = true
      State.user = data.user
      State.csrfToken = data.csrfToken
    } else {
      State.authenticated = false
      State.user = null
      State.csrfToken = null
    }
  } catch {
    State.authenticated = false
    State.user = null
  } finally {
    State.authChecked = true
  }
}

export function navigateTo(hash) {
  window.location.hash = hash
}

// Router SPA
async function handleRouting() {
  const rawHash = window.location.hash.slice(1) || 'landing'
  const app = document.getElementById('app')
  if (!app) return

  const [route, guildId, tab] = rawHash.split('/')
  const routeTitles = {
    landing: 'Noddy — Bot para Discord',
    features: 'Universo — Noddy',
    commands: 'Comandos — Noddy',
    docs: 'Guia — Noddy',
    premium: 'Premium — Noddy',
    support: 'Suporte — Noddy',
    faq: 'Perguntas frequentes — Noddy',
    dashboard: 'Painel — Noddy',
    terms: 'Termos — Noddy',
    privacy: 'Privacidade — Noddy',
  }
  document.title = routeTitles[route] || 'Noddy — Bot para Discord'

  if (route === 'landing' || !route) {
    const { renderLandingPage, hydrateLandingStats } = await import('./pages/landing.js')
    app.innerHTML = renderLandingPage()
    window.scrollTo({ top: 0, behavior: 'instant' })
    hydrateLandingStats()
  } else if (route === 'features') {
    const { renderFeaturesPage } = await import('./pages/features.js')
    app.innerHTML = renderFeaturesPage()
    window.scrollTo({ top: 0, behavior: 'instant' })
  } else if (route === 'commands') {
    const { renderDocsPage } = await import('./pages/docs.js')
    app.innerHTML = renderDocsPage('commands')
    window.scrollTo({ top: 0, behavior: 'instant' })
    setTimeout(() => {
      if (window.filterCommands) window.filterCommands()
    }, 20)
  } else if (route === 'docs') {
    const { renderGuidePage } = await import('./pages/docs.js')
    app.innerHTML = renderGuidePage()
    window.scrollTo({ top: 0, behavior: 'instant' })
  } else if (route === 'premium') {
    const { renderPremiumPage } = await import('./pages/premium.js')
    app.innerHTML = renderPremiumPage()
    window.scrollTo({ top: 0, behavior: 'instant' })
  } else if (route === 'support' || route === 'faq') {
    const { renderSupportPage } = await import('./pages/support.js')
    app.innerHTML = renderSupportPage(route)
    if (route === 'faq') {
      setTimeout(() => {
        document.getElementById('faq-section')?.scrollIntoView({ behavior: 'smooth' })
      }, 60)
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
    }
  } else if (route === 'terms' || route === 'privacy') {
    const { renderLegalPage } = await import('./pages/support.js')
    app.innerHTML = renderLegalPage(route)
    window.scrollTo({ top: 0, behavior: 'instant' })
  } else if (route === 'dashboard') {
    if (!State.authChecked) await checkAuth()
    if (!State.authenticated) {
      window.location.href = '/api/auth/login'
      return
    }
    const { renderDashboardOverview } = await import('./pages/dashboard.js')
    await renderDashboardOverview(app)
    window.scrollTo({ top: 0, behavior: 'instant' })
  } else if (route === 'server' && guildId) {
    if (!State.authChecked) await checkAuth()
    if (!State.authenticated) {
      window.location.href = '/api/auth/login'
      return
    }
    const { renderGuildWorkspace } = await import('./pages/dashboard.js')
    await renderGuildWorkspace(app, guildId, tab || 'overview')
  } else {
    navigateTo('landing')
    return
  }

  app.classList.remove('app-route-enter')
  void app.offsetWidth
  app.classList.add('app-route-enter')
  if (window.lucide) window.lucide.createIcons()
  initPageEffects()
}

// Inicialização
window.addEventListener('DOMContentLoaded', async () => {
  window.addEventListener('hashchange', handleRouting)

  const initialRoute = (window.location.hash.slice(1) || 'landing').split('/')[0]
  const requiresAuth = initialRoute === 'dashboard' || initialRoute === 'server'
  if (requiresAuth) {
    await checkAuth()
    await handleRouting()
  } else {
    const authCheck = checkAuth()
    await handleRouting()
    await authCheck
    if (State.authenticated) {
      document.querySelectorAll('a[href="/api/auth/login"]').forEach((link) => link.setAttribute('href', '#dashboard'))
    }
  }

  const params = new URLSearchParams(window.location.search)
  const authError = params.get('auth_error')
  if (authError) {
    showToast(authError, 'error')
    window.history.replaceState({}, document.title, window.location.pathname + window.location.hash)
  }
})
