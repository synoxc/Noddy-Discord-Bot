import { State, showToast } from '../../app.js'

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[char])
const number = (value) => Number(value || 0).toLocaleString('pt-PT')

function stat(icon, label, value, tone = '#38BDF8') {
  return `<article class="ui-card p-4 flex items-center gap-3"><span class="nodi-mini-icon" style="color:${tone};background:${tone}18"><i data-lucide="${icon}"></i></span><div><strong class="block text-xl font-extrabold font-mono">${number(value)}</strong><small class="text-[9px] text-[var(--color-text-muted)] uppercase tracking-wider">${label}</small></div></article>`
}

export async function renderAdministrationModule(container, guildId) {
  container.innerHTML = `<div class="py-20 flex flex-col items-center"><i data-lucide="loader-2" class="w-7 h-7 animate-spin text-[#38BDF8]"></i><p class="mt-3 text-xs text-[var(--color-text-muted)]">A ler o servidor em tempo real…</p></div>`
  window.lucide?.createIcons()
  try {
    const response = await fetch(`/api/guilds/${guildId}/administration`)
    const data = await response.json()
    if (!data.ok) throw new Error(data.error)
    const auditRows = data.audit.slice(0, 12).map((entry) => `<div class="nodi-log-row"><span class="nodi-log-badge">${escapeHtml(entry.action)}</span><p><strong>${escapeHtml(entry.executor)}</strong>${entry.target ? ` → ${escapeHtml(entry.target)}` : ''}${entry.reason ? `<br><small>${escapeHtml(entry.reason)}</small>` : ''}</p><time>${new Date(entry.createdAt).toLocaleString('pt-PT')}</time></div>`).join('')
    container.innerHTML = `
      <div class="nodi-module-hero mb-7"><div><span class="nodi-module-kicker"><i></i> SERVER CONTROL</span><h2>O servidor inteiro,<br>num centro só.</h2><p>Estado real de canais, cargos, convites, integrações, bans, recursos e auditoria. As ações globais são reservadas ao dono.</p></div><div class="nodi-shield-visual"><i data-lucide="server-cog"></i><span>${data.lockdown ? 'LOCKDOWN<br>ATIVO' : 'SERVIDOR<br>ONLINE'}</span></div></div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        ${stat('users','membros',data.counts.members)}${stat('messages-square','canais',data.counts.channels,'#5865F2')}${stat('shield','cargos',data.counts.roles,'#A78BFA')}${stat('gem','boosts',data.profile.boosts,'#EC4899')}
        ${stat('smile','emojis',data.counts.emojis,'#FACC15')}${stat('stamp','stickers',data.counts.stickers,'#22C55E')}${stat('plug','integrações',data.counts.integrations,'#38BDF8')}${stat('ban','bans',data.counts.bans,'#EF4444')}
      </div>

      <section class="ui-card-elevated p-5 sm:p-6 mb-6"><div class="flex flex-col md:flex-row md:items-center justify-between gap-5"><div><span class="badge-pill ${data.lockdown ? 'bg-[#EF4444]/10 text-[#EF4444]' : 'bg-[#22C55E]/10 text-[#22C55E]'}">${data.lockdown ? 'Proteção de emergência ativa' : 'Operação normal'}</span><h3 class="text-lg font-extrabold mt-3">Lockdown restaurável</h3><p class="text-[11px] text-[var(--color-text-secondary)] mt-2 max-w-2xl leading-relaxed">Bloqueia mensagens e reações nos canais de texto. O Noddy guarda cada permissão anterior e repõe exatamente o estado guardado ao desbloquear.</p></div>${data.owner ? `<button onclick="window.toggleServerLockdown('${guildId}', '${data.lockdown ? 'deactivate' : 'activate'}')" class="${data.lockdown ? 'btn-primary' : 'px-5 py-3 rounded-xl bg-[#EF4444] text-white text-xs font-extrabold'} flex-shrink-0"><i data-lucide="${data.lockdown ? 'lock-open' : 'siren'}" class="w-4 h-4"></i>${data.lockdown ? 'Terminar lockdown' : 'Ativar lockdown'}</button>` : '<span class="text-[10px] text-[var(--color-text-muted)]">Disponível apenas para o dono</span>'}</div></section>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6"><section class="ui-card p-5"><h3 class="text-sm font-extrabold mb-4">Perfil e capacidade</h3><dl class="space-y-3 text-[11px]"><div class="flex justify-between"><dt class="text-[var(--color-text-muted)]">Verificação</dt><dd class="font-bold">${escapeHtml(data.profile.verificationLevel)}</dd></div><div class="flex justify-between"><dt class="text-[var(--color-text-muted)]">Idioma</dt><dd class="font-bold">${escapeHtml(data.profile.preferredLocale)}</dd></div><div class="flex justify-between"><dt class="text-[var(--color-text-muted)]">Nível de boost</dt><dd class="font-bold">Tier ${number(data.profile.premiumTier)}</dd></div><div class="flex justify-between"><dt class="text-[var(--color-text-muted)]">Convites ativos</dt><dd class="font-bold">${number(data.counts.invites)}</dd></div></dl></section><section class="ui-card p-5"><h3 class="text-sm font-extrabold mb-4">Funcionalidades Discord</h3><div class="flex flex-wrap gap-2">${data.profile.features.length ? data.profile.features.map((feature) => `<span class="badge-pill">${escapeHtml(feature.replaceAll('_',' '))}</span>`).join('') : '<span class="nodi-empty">Sem funcionalidades especiais.</span>'}</div></section></div>

      <div class="grid grid-cols-1 xl:grid-cols-[1.25fr_.75fr] gap-5"><section class="ui-card p-5"><div class="flex items-center justify-between mb-4"><h3 class="text-sm font-extrabold">Auditoria recente</h3><span class="badge-pill">Discord Audit Log</span></div><div class="space-y-2">${auditRows || '<p class="nodi-empty">Sem registos disponíveis ou sem permissão para os consultar.</p>'}</div></section><section class="ui-card p-5"><h3 class="text-sm font-extrabold mb-4">Inventário</h3><div class="space-y-3 text-[11px]"><div class="flex justify-between"><span>Canais de texto/voz</span><strong>${number(data.channels.length)}</strong></div><div class="flex justify-between"><span>Cargos geridos</span><strong>${number(data.roles.filter(r=>r.managed).length)}</strong></div><div class="flex justify-between"><span>Integrações ligadas</span><strong>${number(data.integrations.filter(i=>i.enabled).length)}</strong></div><div class="flex justify-between"><span>Convites com limite</span><strong>${number(data.invites.filter(i=>i.maxUses).length)}</strong></div></div></section></div>`
    window.lucide?.createIcons()
  } catch (error) {
    container.innerHTML = `<div class="ui-card p-8 text-center"><h3 class="font-extrabold">Não foi possível abrir o centro do servidor.</h3><p class="text-xs text-[var(--color-text-muted)] mt-2">${escapeHtml(error.message)}</p></div>`
  }
}

window.toggleServerLockdown = async function (guildId, action) {
  const label = action === 'activate' ? 'Ativar lockdown global?' : 'Terminar lockdown e restaurar permissões?'
  if (!window.confirm(label)) return
  const response = await fetch(`/api/guilds/${guildId}/administration/lockdown`, { method:'POST', headers:{ 'Content-Type':'application/json', 'x-csrf-token':State.csrfToken }, body:JSON.stringify({ action }) })
  const data = await response.json()
  showToast(data.ok ? (action === 'activate' ? 'Lockdown ativado.' : 'Permissões restauradas.') : data.error, data.ok ? 'success' : 'error')
  if (data.ok) renderAdministrationModule(document.getElementById('module-body'), guildId)
}
