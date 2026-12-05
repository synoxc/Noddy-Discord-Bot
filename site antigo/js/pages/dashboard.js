import { State, showToast } from '../app.js'
import { DISCORD_INVITE_URL, updateThemeIcons, renderFooter } from '../components/layout.js'
import { escapeHtml, discordId } from '../utils/sanitize.js'

const TAB_LABELS = {
  overview: 'Visão geral',
  settings: 'Configuração',
  moderation: 'Moderação',
  tickets: 'Atendimentos',
  xp: 'Níveis e XP',
  giveaways: 'Sorteios',
  events: 'Eventos',
  lfg: 'Encontrar grupo',
  music: 'Música e voz',
  ai: 'Assistente IA',
  alerts: 'Alertas',
  administration: 'Centro do servidor',
}

window.toggleDashSidebar = function (forceClose = false) {
  const sidebar = document.getElementById('dash-sidebar')
  const backdrop = document.getElementById('dash-sidebar-backdrop')
  if (!sidebar) return

  const isOpen = sidebar.classList.contains('translate-x-0')
  const shouldOpen = forceClose ? false : !isOpen

  sidebar.classList.toggle('-translate-x-full', !shouldOpen)
  sidebar.classList.toggle('translate-x-0', shouldOpen)
  if (backdrop) backdrop.classList.toggle('hidden', !shouldOpen)
}

export async function renderDashboardOverview(container) {
  const displayName = escapeHtml(State.user.global_name || State.user.username)
  const userId = discordId(State.user.id)
  const avatarHash = encodeURIComponent(String(State.user.avatar || ''))
  container.innerHTML = `
    <div class="nv-dashboard-home">
    <header class="xpk-navbar nv-dashboard-top sticky top-0 z-40 w-full">
      <div class="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <a href="#landing" class="flex items-center gap-2.5">
          <div class="w-9 h-9 rounded-full p-1 bg-gradient-to-tr from-[#2563EB] to-[#38BDF8] flex items-center justify-center">
            <img src="/img/emotes/happy.png" alt="Noddy" class="w-full h-full object-contain">
          </div>
          <div class="flex flex-col">
            <span class="font-extrabold text-base tracking-tight leading-none">Noddy</span>
            <span class="text-[10px] font-bold text-[#38BDF8] uppercase tracking-widest mt-0.5">Dashboard</span>
          </div>
        </a>

        <div class="flex items-center gap-2.5">
          <a href="#landing" class="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold xpk-nav-link">Início</a>
          <a href="#docs" class="hidden sm:inline-flex px-3 py-1.5 text-xs font-semibold xpk-nav-link">Guia</a>

          <button
            type="button"
            onclick="window.toggleXpkTheme()"
            aria-label="Alternar tema"
            class="btn-surface w-9 h-9 rounded-lg flex items-center justify-center"
          >
            <i data-lucide="sun" data-theme-icon="sun" class="w-4 h-4 text-[#FACC15] hidden"></i>
            <i data-lucide="moon" data-theme-icon="moon" class="w-4 h-4 text-[#38BDF8]"></i>
          </button>

          <div class="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)]">
            <img src="https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.png" class="w-5 h-5 rounded-full bg-slate-800" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
            <span class="text-xs font-semibold hidden sm:inline">${displayName}</span>
          </div>

          <button onclick="window.logoutUser()" class="btn-surface w-9 h-9 rounded-lg flex items-center justify-center text-[var(--color-text-secondary)] hover:text-[#EF4444]" title="Terminar Sessão">
            <i data-lucide="log-out" class="w-4 h-4"></i>
          </button>
        </div>
      </div>
    </header>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 py-12 flex-1 w-full nv-dashboard-picker">
      <div class="mb-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span class="badge-pill bg-[var(--color-primary-soft)] text-[#38BDF8] mb-2">Servidores</span>
          <h1 class="text-3xl sm:text-4xl font-extrabold tracking-tight">Que servidor vamos melhorar?</h1>
          <p class="text-[var(--color-text-secondary)] text-sm mt-1">
            Apenas servidores onde és Dono ou tens permissão de Administrador / Gerir Servidor aparecem aqui.
          </p>
        </div>
        <a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="btn-primary px-5 py-2.5 text-xs flex-shrink-0">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>Adicionar outro servidor</span>
        </a>
      </div>

      <div id="guilds-grid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
        <div class="col-span-full py-12 flex flex-col items-center justify-center text-[var(--color-text-muted)]">
          <i data-lucide="loader-2" class="w-7 h-7 animate-spin text-[#38BDF8] mb-3"></i>
          <span class="text-sm font-medium">A carregar servidores com autorização...</span>
        </div>
      </div>
    </div>

    ${renderFooter()}
    </div>
  `

  updateThemeIcons()
  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch('/api/guilds')
    const data = await res.json()

    const gridEl = document.getElementById('guilds-grid')
    if (!gridEl) return

    if (!data.ok || !data.guilds || data.guilds.length === 0) {
      gridEl.innerHTML = `
        <div class="col-span-full ui-card-elevated p-10 text-center flex flex-col items-center max-w-lg mx-auto">
          <img src="/img/panels/panel-404-lost.jpg" alt="Nenhum servidor encontrado" class="w-44 h-auto rounded-[var(--radius-xl)] mb-5 border border-[var(--color-border)]">
          <h3 class="text-lg font-extrabold mb-2">Nenhum Servidor Encontrado</h3>
          <p class="text-xs sm:text-sm text-[var(--color-text-secondary)] mb-6">
            Não foram encontrados servidores onde tenhas permissão de Administrador ou Gerir Servidor.
          </p>
          <a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="btn-primary px-6 py-2.5 text-xs">
            Adicionar Noddy a um servidor
          </a>
        </div>
      `
      if (window.lucide) window.lucide.createIcons()
      return
    }

    gridEl.innerHTML = data.guilds
      .map(
        (g) => {
          const guildName = escapeHtml(g.name)
          const guildId = discordId(g.id)
          const guildIcon = escapeHtml(g.icon || '')
          return `
      <div class="ui-card ui-card-interactive nv-guild-card p-5 flex flex-col justify-between group">
        <div class="flex items-center gap-3.5 mb-5">
          ${
            guildIcon
              ? `<img src="${guildIcon}" class="w-12 h-12 rounded-[var(--radius-xl)] object-cover border border-[var(--color-border)]">`
              : `<div class="w-12 h-12 rounded-[var(--radius-xl)] bg-[var(--color-surface-alt)] border border-[var(--color-border)] flex items-center justify-center font-extrabold text-sm">${guildName.slice(0, 2).toUpperCase()}</div>`
          }
          <div class="flex-1 min-w-0">
            <h3 class="font-bold text-sm truncate group-hover:text-[#38BDF8] transition">${guildName}</h3>
            <span class="text-[11px] font-semibold inline-flex items-center gap-1 mt-0.5 ${g.owner ? 'text-[#FACC15]' : 'text-[#22C55E]'}">
              <i data-lucide="${g.owner ? 'crown' : 'shield'}" class="w-3 h-3"></i>
              ${g.owner ? 'Dono' : 'Administrador'}
            </span>
          </div>
        </div>

        <div class="pt-3.5 border-t border-[var(--color-border)] flex items-center justify-between">
          <span class="text-[11px] font-mono text-[#22C55E] flex items-center gap-1.5">
            <span class="w-1.5 h-1.5 rounded-full bg-[#22C55E]"></span> Operacional
          </span>
          <button onclick="window.location.hash='server/${guildId}/overview'" class="btn-primary px-3.5 py-1.5 text-xs"><span>Gerir</span></button>
        </div>
      </div>
    `
        }
      )
      .join('')

    if (window.lucide) window.lucide.createIcons()
  } catch (err) {
    showToast('Falha ao carregar servidores do Discord: ' + err.message, 'error')
  }
}

window.logoutUser = async function () {
  try {
    await fetch('/api/auth/logout', { method: 'POST' })
    State.authenticated = false
    State.user = null
    window.location.href = '/'
  } catch {
    window.location.href = '/'
  }
}

export async function renderGuildWorkspace(container, guildId, tab = 'overview') {
  guildId = discordId(guildId)
  if (!guildId) {
    window.location.hash = 'dashboard'
    return
  }
  const tabLabel = TAB_LABELS[tab] || 'Visão geral'
  const displayName = escapeHtml(State.user.global_name || State.user.username)
  const userId = discordId(State.user.id)
  const avatarHash = encodeURIComponent(String(State.user.avatar || ''))
  container.innerHTML = `
    <div class="nv-workspace flex-1 flex overflow-x-hidden min-h-screen relative">
      <div id="dash-sidebar-backdrop" onclick="window.toggleDashSidebar(true)" class="hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-30 lg:hidden"></div>

      <!-- SaaS Sidebar (Mobbin / Linear style) -->
      <aside id="dash-sidebar" class="nv-dash-sidebar fixed lg:sticky top-0 left-0 h-screen w-68 border-r border-[var(--color-border)] bg-[var(--color-surface)] flex flex-col justify-between flex-shrink-0 z-40 transform -translate-x-full lg:translate-x-0 transition-transform duration-200">
        <div class="flex flex-col min-h-0 flex-1">
          <!-- Brand & Server Switcher -->
          <div class="p-4 border-b border-[var(--color-border)] flex items-center justify-between gap-2">
            <div class="flex items-center gap-2.5 min-w-0" id="sidebar-guild-info">
              <div class="w-8 h-8 rounded-lg bg-[var(--color-surface-alt)] animate-pulse flex-shrink-0"></div>
              <div class="flex flex-col min-w-0">
                <span class="text-xs font-bold truncate">A carregar...</span>
                <span class="text-[10px] text-[var(--color-text-muted)] font-mono truncate">${guildId}</span>
              </div>
            </div>
            <div class="flex items-center gap-1 flex-shrink-0">
              <a href="#dashboard" class="p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[#38BDF8] hover:bg-[var(--color-primary-soft)] transition" title="Mudar Servidor">
                <i data-lucide="arrow-left-right" class="w-4 h-4"></i>
              </a>
              <button onclick="window.toggleDashSidebar(true)" class="lg:hidden p-1.5 rounded-lg text-[var(--color-text-secondary)] hover:text-[#EF4444]" aria-label="Fechar menu">
                <i data-lucide="x" class="w-4 h-4"></i>
              </button>
            </div>
          </div>

          <!-- Primary Modules -->
          <nav class="p-3 flex flex-col gap-0.5 overflow-y-auto flex-1 text-xs">
            <div class="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider px-3 py-1.5">Geral</div>
            <button onclick="window.switchTab('${guildId}', 'overview')" class="nav-tab ${tab === 'overview' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="layout-grid" class="w-4 h-4"></i><span>Visão geral</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'settings')" class="nav-tab ${tab === 'settings' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="sliders-horizontal" class="w-4 h-4"></i><span>Configuração</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'administration')" class="nav-tab ${tab === 'administration' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="server-cog" class="w-4 h-4 text-[#FACC15]"></i><span>Centro do servidor</span>
            </button>

            <div class="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider px-3 py-1.5 mt-3">Comunidade &amp; Segurança</div>
            <button onclick="window.switchTab('${guildId}', 'moderation')" class="nav-tab ${tab === 'moderation' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="shield-check" class="w-4 h-4 text-[#EF4444]"></i><span>Noddy Moderação</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'tickets')" class="nav-tab ${tab === 'tickets' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="ticket" class="w-4 h-4 text-[#5865F2]"></i><span>Atendimentos</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'xp')" class="nav-tab ${tab === 'xp' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="trophy" class="w-4 h-4 text-[#38BDF8]"></i><span>Níveis e XP</span>
            </button>

            <div class="text-[10px] font-bold text-[var(--color-text-muted)] uppercase tracking-wider px-3 py-1.5 mt-3">Automação &amp; Multimédia</div>
            <button onclick="window.switchTab('${guildId}', 'giveaways')" class="nav-tab ${tab === 'giveaways' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="gift" class="w-4 h-4 text-[#FACC15]"></i><span>Sorteios</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'events')" class="nav-tab ${tab === 'events' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="calendar" class="w-4 h-4 text-[#22C55E]"></i><span>Eventos</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'lfg')" class="nav-tab ${tab === 'lfg' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="users" class="w-4 h-4 text-[#38BDF8]"></i><span>LFG</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'music')" class="nav-tab ${tab === 'music' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="music" class="w-4 h-4 text-[#EC4899]"></i><span>Música e voz</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'ai')" class="nav-tab ${tab === 'ai' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="sparkles" class="w-4 h-4 text-[#38BDF8]"></i><span>Assistente IA</span>
            </button>
            <button onclick="window.switchTab('${guildId}', 'alerts')" class="nav-tab ${tab === 'alerts' ? 'active' : ''} flex items-center gap-2.5 px-3 py-2 font-medium text-left">
              <i data-lucide="bell" class="w-4 h-4 text-[#22C55E]"></i><span>Integrations &amp; Alerts</span>
            </button>
          </nav>
        </div>

        <!-- Bottom Sidebar (Help, Documentation, Account) -->
        <div class="border-t border-[var(--color-border)] p-3 space-y-2">
          <div class="flex items-center gap-1 px-1">
            <a href="#support" class="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] transition">
              <i data-lucide="help-circle" class="w-3.5 h-3.5"></i><span>Ajuda</span>
            </a>
            <a href="#docs" class="flex-1 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] transition">
              <i data-lucide="book-open" class="w-3.5 h-3.5"></i><span>Guia</span>
            </a>
          </div>
          <div class="p-2 rounded-lg bg-[var(--color-surface-alt)] border border-[var(--color-border)] flex items-center justify-between">
            <div class="flex items-center gap-2.5 min-w-0">
              <img src="https://cdn.discordapp.com/avatars/${userId}/${avatarHash}.png" class="w-7 h-7 rounded-full bg-slate-800" onerror="this.src='https://cdn.discordapp.com/embed/avatars/0.png'">
              <div class="flex flex-col min-w-0">
                <span class="text-xs font-bold truncate">${displayName}</span>
                <span class="text-[10px] text-[var(--color-text-muted)] font-mono">OAuth2</span>
              </div>
            </div>
            <button onclick="window.logoutUser()" class="p-1.5 rounded-md text-[var(--color-text-secondary)] hover:text-[#EF4444] transition" title="Sair">
              <i data-lucide="log-out" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>
      </aside>

      <!-- Main Workspace -->
      <main class="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header class="xpk-navbar sticky top-0 z-20 h-14 px-4 sm:px-8 flex items-center justify-between gap-3">
          <div class="flex items-center gap-3 min-w-0">
            <button onclick="window.toggleDashSidebar()" class="lg:hidden btn-surface w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" aria-label="Abrir módulos">
              <i data-lucide="menu" class="w-4 h-4"></i>
            </button>
            <div class="flex items-center gap-2 text-xs font-medium text-[var(--color-text-muted)] truncate">
              <a href="#landing" class="hover:text-[#38BDF8] transition hidden sm:inline">Nodi</a>
              <span class="hidden sm:inline">/</span>
              <a href="#dashboard" class="hover:text-[#38BDF8] transition">Servidores</a>
              <span>/</span>
              <span id="breadcrumb-guild-name" class="font-semibold text-[var(--color-text)] truncate">A carregar...</span>
              <span>/</span>
              <span class="text-[#38BDF8] font-bold uppercase tracking-wider text-[11px]">${tabLabel}</span>
            </div>
          </div>

          <div class="flex items-center gap-2 flex-shrink-0">
            <a href="#commands" class="hidden sm:inline-flex btn-surface px-3 py-1.5 text-xs">
              <i data-lucide="terminal" class="w-3.5 h-3.5 text-[#38BDF8]"></i>
              <span>Comandos</span>
            </a>
            <button
              type="button"
              onclick="window.toggleXpkTheme()"
              aria-label="Alternar tema"
              class="btn-surface w-8 h-8 rounded-lg flex items-center justify-center"
            >
              <i data-lucide="sun" data-theme-icon="sun" class="w-4 h-4 text-[#FACC15] hidden"></i>
              <i data-lucide="moon" data-theme-icon="moon" class="w-4 h-4 text-[#38BDF8]"></i>
            </button>
            <span class="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#22C55E]/12 text-[#22C55E] text-[11px] font-bold">
              <span class="w-1.5 h-1.5 rounded-full bg-[#22C55E]"></span>
              Sincronizado
            </span>
          </div>
        </header>

        <div id="module-body" class="nv-module-body p-4 sm:p-8 max-w-6xl w-full mx-auto flex-1">
          <div class="py-20 flex flex-col items-center justify-center text-[var(--color-text-muted)]">
            <i data-lucide="loader-2" class="w-7 h-7 animate-spin text-[#38BDF8] mb-3"></i>
            <span class="text-sm font-medium">A carregar módulo...</span>
          </div>
        </div>
      </main>
    </div>
  `

  updateThemeIcons()
  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}`)
    const data = await res.json()
    if (!data.ok) {
      showToast(data.error || 'Erro ao carregar servidor.', 'error')
      window.location.hash = 'dashboard'
      return
    }

    const infoEl = document.getElementById('sidebar-guild-info')
    const breadcrumbEl = document.getElementById('breadcrumb-guild-name')
    if (infoEl) {
      const guildName = escapeHtml(data.guild.name)
      const guildIcon = escapeHtml(data.guild.icon || '')
      infoEl.innerHTML = `
        ${
          guildIcon
            ? `<img src="${guildIcon}" class="w-8 h-8 rounded-lg object-cover border border-[var(--color-border)] flex-shrink-0">`
            : `<div class="w-8 h-8 rounded-lg bg-[var(--color-surface-alt)] border border-[var(--color-border)] flex items-center justify-center font-bold text-xs flex-shrink-0">${guildName.slice(0, 2).toUpperCase()}</div>`
        }
        <div class="flex flex-col min-w-0">
          <span class="text-xs font-bold truncate">${guildName}</span>
          <span class="text-[10px] text-[#22C55E] font-mono">Online</span>
        </div>
      `
    }
    if (breadcrumbEl) breadcrumbEl.textContent = data.guild.name

    await renderModuleTab(guildId, tab, data)
  } catch (err) {
    showToast('Erro de comunicação: ' + err.message, 'error')
  }
}

window.switchTab = function (guildId, tabName) {
  window.toggleDashSidebar(true)
  window.location.hash = `server/${guildId}/${tabName}`
}

async function renderModuleTab(guildId, tab, guildData) {
  const moduleBody = document.getElementById('module-body')
  if (!moduleBody) return

  if (tab === 'overview') {
    renderOverviewTab(moduleBody, guildId, guildData)
  } else if (tab === 'moderation') {
    const { renderModerationModule } = await import('./modules/moderation.js')
    await renderModerationModule(moduleBody, guildId)
  } else if (tab === 'tickets') {
    const { renderTicketsModule } = await import('./modules/tickets.js')
    await renderTicketsModule(moduleBody, guildId)
  } else if (tab === 'xp') {
    const { renderXpModule } = await import('./modules/xp.js')
    await renderXpModule(moduleBody, guildId)
  } else if (tab === 'giveaways') {
    const { renderGiveawaysModule } = await import('./modules/giveaways.js')
    await renderGiveawaysModule(moduleBody, guildId)
  } else if (tab === 'events') {
    const { renderEventsModule } = await import('./modules/events.js')
    await renderEventsModule(moduleBody, guildId)
  } else if (tab === 'lfg') {
    const { renderLfgModule } = await import('./modules/lfg.js')
    await renderLfgModule(moduleBody, guildId)
  } else if (tab === 'music') {
    const { renderMusicModule } = await import('./modules/music.js')
    await renderMusicModule(moduleBody, guildId)
  } else if (tab === 'ai') {
    const { renderAiModule } = await import('./modules/ai.js')
    await renderAiModule(moduleBody, guildId)
  } else if (tab === 'alerts') {
    const { renderAlertsModule } = await import('./modules/alerts.js')
    await renderAlertsModule(moduleBody, guildId)
  } else if (tab === 'administration') {
    const { renderAdministrationModule } = await import('./modules/administration.js')
    await renderAdministrationModule(moduleBody, guildId)
  } else if (tab === 'settings') {
    const { renderSettingsModule } = await import('./modules/settings.js')
    await renderSettingsModule(moduleBody, guildId)
  }

  if (window.lucide) window.lucide.createIcons()
}

function renderOverviewTab(container, guildId, data) {
  const health = Number(data.stats.healthScore || 0)
  const planName = escapeHtml(data.plan?.name || 'Noddy Free')
  const guildName = escapeHtml(data.guild.name)
  container.innerHTML = `
    <div class="nv-overview-heading mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div>
        <h2 class="text-2xl font-extrabold">O teu servidor, num relance</h2>
        <p class="text-xs text-[var(--color-text-secondary)] mt-1">Estado dos sistemas em tempo real para ${guildName}.</p>
      </div>
      <div class="flex items-center gap-2"><span class="badge-pill bg-[var(--color-primary-soft)] text-[#38BDF8]">${planName}</span><span class="text-xs font-mono text-[var(--color-text-muted)]">Guild ID: ${guildId}</span></div>
    </div>

    <div class="ui-card-elevated nv-quick-panel p-6 mb-8 overflow-hidden relative">
      <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
        <div class="flex items-center gap-5">
          <div class="w-20 h-20 rounded-full flex items-center justify-center flex-shrink-0" style="background:conic-gradient(#38BDF8 ${health * 3.6}deg,var(--color-surface-alt) 0);padding:7px"><div class="w-full h-full rounded-full bg-[var(--color-surface)] flex flex-col items-center justify-center"><strong class="text-xl font-extrabold">${health}</strong><span class="text-[9px] font-bold text-[var(--color-text-muted)]">PULSE</span></div></div>
          <div><span class="text-[10px] font-bold tracking-[.18em] text-[#38BDF8]">NODDY PULSE · AO VIVO</span><h3 class="text-xl font-extrabold mt-1">${health >= 80 ? 'O servidor está pronto para crescer.' : 'Há potencial por desbloquear.'}</h3><p class="text-xs text-[var(--color-text-secondary)] mt-1">${data.stats.configuredModules || 0}/7 módulos essenciais · ${data.stats.membersCount || 0} membros · ${data.stats.channelsCount || 0} canais</p></div>
        </div>
        <div class="grid grid-cols-2 gap-2 min-w-[250px]">
          <button onclick="window.switchTab('${guildId}', 'settings')" class="btn-primary px-4 py-2.5 text-xs"><i data-lucide="wand-sparkles" class="w-4 h-4"></i> Melhorar agora</button>
          <a href="#commands" class="btn-surface px-4 py-2.5 text-xs flex items-center justify-center gap-2"><i data-lucide="command" class="w-4 h-4"></i> Abrir OS</a>
        </div>
      </div>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
      <div class="ui-card nv-stat-card p-5">
        <div class="text-xs font-semibold text-[var(--color-text-muted)] mb-1">Cargos por Nível</div>
        <div class="text-3xl font-extrabold font-mono">${data.stats.levelRolesCount || 0}</div>
        <div class="text-[11px] text-[#38BDF8] font-medium mt-1">Configurados no SQLite</div>
      </div>
      <div class="ui-card nv-stat-card p-5">
        <div class="text-xs font-semibold text-[var(--color-text-muted)] mb-1">Tickets Totais</div>
        <div class="text-3xl font-extrabold font-mono">${data.stats.ticketsCount || 0}</div>
        <div class="text-[11px] text-[#5865F2] font-medium mt-1">Registos no Histórico</div>
      </div>
      <div class="ui-card nv-stat-card p-5">
        <div class="text-xs font-semibold text-[var(--color-text-muted)] mb-1">Sorteios Ativos</div>
        <div class="text-3xl font-extrabold font-mono">${data.stats.activeGiveawaysCount || 0}</div>
        <div class="text-[11px] text-[#FACC15] font-medium mt-1">Em Curso no Servidor</div>
      </div>
      <div class="ui-card nv-stat-card p-5">
        <div class="text-xs font-semibold text-[var(--color-text-muted)] mb-1">Eventos &amp; Torneios</div>
        <div class="text-3xl font-extrabold font-mono">${data.stats.upcomingEventsCount || 0}</div>
        <div class="text-[11px] text-[#22C55E] font-medium mt-1">Agendados pela Staff</div>
      </div>
    </div>

    <div class="ui-card-elevated nv-quick-panel p-6">
      <h3 class="text-sm font-bold mb-4">Ações Rápidas de Configuração</h3>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button onclick="window.switchTab('${guildId}', 'moderation')" class="ui-card ui-card-interactive p-4 text-left flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-[#EF4444]/15 text-[#EF4444] flex items-center justify-center flex-shrink-0">
            <i data-lucide="shield" class="w-4 h-4"></i>
          </div>
          <div>
            <div class="text-xs font-bold">Canal de Logs</div>
            <div class="text-[11px] text-[var(--color-text-muted)]">Auditar infrações</div>
          </div>
        </button>
        <button onclick="window.switchTab('${guildId}', 'tickets')" class="ui-card ui-card-interactive p-4 text-left flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-[#5865F2]/15 text-[#5865F2] flex items-center justify-center flex-shrink-0">
            <i data-lucide="ticket" class="w-4 h-4"></i>
          </div>
          <div>
            <div class="text-xs font-bold">Atendimento</div>
            <div class="text-[11px] text-[var(--color-text-muted)]">Categoria de tickets</div>
          </div>
        </button>
        <button onclick="window.switchTab('${guildId}', 'xp')" class="ui-card ui-card-interactive p-4 text-left flex items-center gap-3">
          <div class="w-9 h-9 rounded-lg bg-[var(--color-primary-soft)] text-[#38BDF8] flex items-center justify-center flex-shrink-0">
            <i data-lucide="trophy" class="w-4 h-4"></i>
          </div>
          <div>
            <div class="text-xs font-bold">Recompensas XP</div>
            <div class="text-[11px] text-[var(--color-text-muted)]">Cargos por nível</div>
          </div>
        </button>
      </div>
    </div>
  `
  if (window.lucide) window.lucide.createIcons()
}
