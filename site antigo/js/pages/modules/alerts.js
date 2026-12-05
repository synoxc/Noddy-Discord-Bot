import { showToast, State } from '../../app.js'

const platformName = { youtube:'YouTube', twitch:'Twitch', tiktok:'TikTok', kick:'Kick' }
const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[char])

export async function renderAlertsModule(container, guildId) {
  container.innerHTML = `
    <div class="nodi-module-hero mb-7"><div><span class="nodi-module-kicker"><i></i> CREATOR RADAR</span><h2>Quando o criador publica,<br>o servidor sabe.</h2><p>Liga YouTube, Twitch e Kick a notificações automáticas. O TikTok fica preparado para autorização individual através da API oficial.</p></div><div class="nodi-shield-visual"><i data-lucide="radio-tower"></i><span>ALERTAS<br>AO VIVO</span></div></div>

    <section class="ui-card p-5 sm:p-6 mb-6"><div class="flex items-center justify-between gap-4 mb-5"><div><h3 class="text-base font-extrabold">Adicionar criador</h3><p class="text-[11px] text-[var(--color-text-muted)] mt-1">YouTube aceita ID UC… ou link /channel/. Twitch aceita @utilizador ou URL.</p></div><span class="badge-pill">Sem spam inicial</span></div>
      <div class="grid grid-cols-1 md:grid-cols-[150px_1fr_1fr_auto] gap-3"><select id="creator-platform" class="ui-input text-xs"><option value="youtube">YouTube</option><option value="twitch">Twitch</option><option value="tiktok">TikTok</option><option value="kick">Kick</option></select><input id="creator-account" class="ui-input text-xs" placeholder="Conta, canal ou URL"><input id="creator-channel" class="ui-input text-xs font-mono" placeholder="ID do canal de notificações"><button onclick="window.addCreatorAlert('${guildId}')" class="btn-primary px-5 text-xs"><i data-lucide="plus" class="w-4 h-4"></i>Adicionar</button></div>
      <div id="creator-capabilities" class="flex flex-wrap gap-2 mt-4"></div><div id="creator-list" class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-5"><p class="nodi-empty">A carregar criadores…</p></div>
    </section>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-5"><section class="ui-card p-6"><div class="flex items-center gap-3 mb-4"><span class="nodi-mini-icon"><i data-lucide="gift"></i></span><div><h3 class="text-sm font-extrabold">Jogos gratuitos</h3><p class="text-[10px] text-[var(--color-text-muted)]">Radar horário da Epic Games.</p></div></div><input id="free-games-ch" class="ui-input w-full text-xs font-mono" placeholder="ID do canal"><button onclick="window.saveFreeGamesAlert('${guildId}')" class="btn-primary w-full mt-4 py-2.5 text-xs">Guardar canal</button></section><section class="ui-card p-6"><div class="flex items-center gap-3 mb-4"><span class="nodi-mini-icon"><i data-lucide="zap"></i></span><div><h3 class="text-sm font-extrabold">Notas do Valorant</h3><p class="text-[10px] text-[var(--color-text-muted)]">Atualizações oficiais da Riot.</p></div></div><input id="patch-channel" class="ui-input w-full text-xs font-mono" placeholder="ID do canal"><button onclick="window.savePatchAlert('${guildId}')" class="btn-primary w-full mt-4 py-2.5 text-xs">Guardar feed</button></section></div>`
  window.lucide?.createIcons()
  await loadCreatorAlerts(guildId)
}

async function loadCreatorAlerts(guildId) {
  try {
    const res = await fetch(`/api/guilds/${guildId}/alerts`), data = await res.json()
    if (!data.ok) return showToast(data.error, 'error')
    document.getElementById('free-games-ch').value = data.settings.free_games_channel_id || ''
    document.getElementById('patch-channel').value = data.feeds.find((f) => f.game === 'valorant')?.channel_id || ''
    document.getElementById('creator-capabilities').innerHTML = Object.entries(data.capabilities).map(([key, ready]) => `<span class="px-2.5 py-1 rounded-full text-[9px] font-bold ${ready ? 'bg-[#22C55E]/10 text-[#22C55E]' : 'bg-[var(--color-surface-alt)] text-[var(--color-text-muted)]'}">${platformName[key]} · ${ready ? 'automático' : 'aguarda API oficial'}</span>`).join('')
    const list = document.getElementById('creator-list')
    list.innerHTML = data.creators.length ? data.creators.map((alert) => `<article class="nodi-log-row"><span class="nodi-log-badge">${escapeHtml(platformName[alert.platform] || alert.platform)}</span><p><strong>${escapeHtml(alert.account)}</strong><br><small>Canal ${escapeHtml(alert.channel_id)}</small></p><button onclick="window.removeCreatorAlert('${escapeHtml(guildId)}', ${Number(alert.id)})" class="p-2 text-[#EF4444]" aria-label="Remover"><i data-lucide="trash-2" class="w-4 h-4"></i></button></article>`).join('') : '<p class="nodi-empty md:col-span-2">Ainda não adicionaste criadores.</p>'
    window.lucide?.createIcons()
  } catch (error) { showToast(`Falha ao carregar alertas: ${error.message}`, 'error') }
}

window.addCreatorAlert = async function (guildId) {
  const payload = { platform:document.getElementById('creator-platform')?.value, account:document.getElementById('creator-account')?.value.trim(), channel_id:document.getElementById('creator-channel')?.value.trim() }
  if (!payload.account || !payload.channel_id) return showToast('Preenche a conta e o canal.', 'error')
  const res = await fetch(`/api/guilds/${guildId}/alerts/creator`, {method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':State.csrfToken},body:JSON.stringify(payload)}), data = await res.json()
  showToast(data.ok ? 'Criador adicionado.' : data.error, data.ok ? 'success' : 'error'); if (data.ok) loadCreatorAlerts(guildId)
}
window.removeCreatorAlert = async function (guildId, id) { const res=await fetch(`/api/guilds/${guildId}/alerts/creator/${id}`,{method:'DELETE',headers:{'x-csrf-token':State.csrfToken}}),data=await res.json();showToast(data.ok?'Alerta removido.':data.error,data.ok?'success':'error');if(data.ok)loadCreatorAlerts(guildId) }
window.saveFreeGamesAlert = async function (guildId) { const free_games_channel_id=document.getElementById('free-games-ch')?.value.trim();const res=await fetch(`/api/guilds/${guildId}/settings`,{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':State.csrfToken},body:JSON.stringify({free_games_channel_id})}),data=await res.json();showToast(data.ok?'Canal guardado.':data.error,data.ok?'success':'error') }
window.savePatchAlert = async function (guildId) { const channel_id=document.getElementById('patch-channel')?.value.trim();if(!channel_id)return showToast('Preenche o canal.','error');const res=await fetch(`/api/guilds/${guildId}/alerts/patchnotes`,{method:'POST',headers:{'Content-Type':'application/json','x-csrf-token':State.csrfToken},body:JSON.stringify({game:'valorant',channel_id})}),data=await res.json();showToast(data.ok?'Feed guardado.':data.error,data.ok?'success':'error') }
