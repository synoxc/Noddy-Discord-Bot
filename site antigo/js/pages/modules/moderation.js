import { showToast, State } from '../../app.js'

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' })[char])

const ruleCard = (id, icon, title, copy, tone = 'sky') => `
  <label class="nodi-rule-card" for="${id}">
    <span class="nodi-rule-icon nodi-rule-${tone}"><i data-lucide="${icon}"></i></span>
    <span class="nodi-rule-copy"><strong>${title}</strong><small>${copy}</small></span>
    <input id="${id}" type="checkbox" class="nodi-rule-checkbox"><i class="nodi-rule-switch"></i>
  </label>`

export async function renderModerationModule(container, guildId) {
  container.innerHTML = `
    <div class="nodi-module-hero nodi-moderation-hero mb-7">
      <div><span class="nodi-module-kicker"><i></i> NODDY MODERAÇÃO</span><h2>Tu decides as regras.<br>O Noddy aplica-as.</h2><p>Escolhe exatamente o que deve ser moderado. Todas as ações ficam visíveis e podem ser revistas pela equipa.</p></div>
      <div class="nodi-shield-visual"><i data-lucide="shield-check"></i><span>PROTEÇÃO<br>CONFIGURÁVEL</span></div>
    </div>

    <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div><h3 class="text-lg font-extrabold">Motor automático</h3><p class="text-xs text-[var(--color-text-muted)] mt-1">Desligado por omissão. Ativa apenas as regras que fizerem sentido.</p></div>
      <label class="nodi-master-toggle"><input id="automod-enabled" type="checkbox"><span><i></i></span><b>AutoMod ativo</b></label>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 mb-7">
      ${ruleCard('rule-bad-words', 'message-circle-warning', 'Linguagem bloqueada', 'Apaga palavrões e palavras personalizadas.', 'red')}
      ${ruleCard('rule-spam', 'waves', 'Spam e repetição', 'Deteta rajadas e mensagens repetidas.', 'gold')}
      ${ruleCard('rule-invites', 'link-2-off', 'Convites externos', 'Bloqueia links discord.gg não autorizados.', 'violet')}
      ${ruleCard('rule-caps', 'case-upper', 'Excesso de maiúsculas', 'Intervém apenas em mensagens longas.', 'sky')}
      ${ruleCard('rule-links', 'globe-lock', 'Links externos', 'Bloqueia URLs quando o servidor é fechado.', 'mint')}
      ${ruleCard('anti-raid-toggle', 'users-round', 'Proteção anti-raid', 'Mantém a defesa de entradas em massa.', 'blue')}
    </div>

    <div class="grid grid-cols-1 xl:grid-cols-2 gap-5 mb-7">
      <section class="ui-card p-5 sm:p-6">
        <div class="flex items-center gap-3 mb-5"><span class="nodi-mini-icon"><i data-lucide="list-filter"></i></span><div><h3 class="text-sm font-extrabold">Palavras personalizadas</h3><p class="text-[11px] text-[var(--color-text-muted)]">Uma por linha ou separadas por vírgulas.</p></div></div>
        <textarea id="blocked-words" rows="6" class="ui-input w-full text-xs resize-y" placeholder="palavra 1&#10;palavra 2"></textarea>
      </section>
      <section class="ui-card p-5 sm:p-6">
        <div class="flex items-center gap-3 mb-5"><span class="nodi-mini-icon"><i data-lucide="gavel"></i></span><div><h3 class="text-sm font-extrabold">Resposta e auditoria</h3><p class="text-[11px] text-[var(--color-text-muted)]">A mensagem é apagada e o aviso é enviado por DM.</p></div></div>
        <label class="text-xs font-bold block mb-1.5">Canal de logs (ID)</label><input id="mod-channel-input" class="ui-input w-full text-xs font-mono mb-4" placeholder="Canal privado da equipa">
        <label class="text-xs font-bold block mb-1.5">Timeout depois da infração</label>
        <select id="automod-timeout" class="ui-input w-full text-xs"><option value="0">Sem timeout</option><option value="60">1 minuto</option><option value="300">5 minutos</option><option value="3600">1 hora</option><option value="86400">1 dia</option></select>
      </section>
    </div>

    <div class="flex justify-end mb-8"><button onclick="window.saveModeration('${guildId}')" class="btn-primary px-6 py-3 text-xs"><i data-lucide="save" class="w-4 h-4"></i>Guardar política de moderação</button></div>

    <div class="grid grid-cols-1 xl:grid-cols-2 gap-5">
      <section class="ui-card p-5"><h3 class="text-sm font-extrabold mb-4">Incidentes recentes</h3><div id="memory-list" class="space-y-2 max-h-80 overflow-y-auto"><p class="text-xs text-[var(--color-text-muted)]">A carregar…</p></div></section>
      <section class="ui-card p-5"><h3 class="text-sm font-extrabold mb-4">Ações da equipa e do AutoMod</h3><div id="mod-logs-body" class="space-y-2 max-h-80 overflow-y-auto"><p class="text-xs text-[var(--color-text-muted)]">A carregar…</p></div></section>
    </div>`

  window.lucide?.createIcons()
  try {
    const res = await fetch(`/api/guilds/${guildId}/moderation`)
    const data = await res.json()
    if (!data.ok) return showToast(data.error, 'error')
    const s = data.settings
    const values = {
      'automod-enabled': s.automod_enabled, 'rule-bad-words': s.automod_bad_words,
      'rule-spam': s.automod_spam, 'rule-invites': s.automod_invites,
      'rule-caps': s.automod_caps, 'rule-links': s.automod_links, 'anti-raid-toggle': s.anti_raid,
    }
    Object.entries(values).forEach(([id, value]) => { const el = document.getElementById(id); if (el) el.checked = Boolean(value) })
    document.getElementById('mod-channel-input').value = s.mod_log_channel_id || ''
    document.getElementById('automod-timeout').value = String(s.automod_timeout_seconds || 0)
    document.getElementById('blocked-words').value = (s.blocked_words || []).join('\n')

    const memory = document.getElementById('memory-list')
    memory.innerHTML = data.memoryCases.length ? data.memoryCases.map((c) => `<div class="nodi-log-row"><span class="nodi-log-badge">${escapeHtml(c.event_type || 'incidente')}</span><p>${escapeHtml(c.summary)}</p><time>${new Date(c.created_at).toLocaleDateString('pt-PT')}</time></div>`).join('') : '<p class="nodi-empty">Ainda não existem incidentes.</p>'
    const logs = document.getElementById('mod-logs-body')
    logs.innerHTML = data.logs.length ? data.logs.map((l) => `<div class="nodi-log-row"><span class="nodi-log-badge">${escapeHtml(l.action)}</span><p>${escapeHtml(l.reason || 'Sem motivo indicado')}</p><time>${new Date(l.created_at).toLocaleString('pt-PT')}</time></div>`).join('') : '<p class="nodi-empty">Ainda não existem ações registadas.</p>'
  } catch (error) { showToast(`Falha ao carregar moderação: ${error.message}`, 'error') }
}

window.saveModeration = async function (guildId) {
  const checked = (id) => Boolean(document.getElementById(id)?.checked)
  const payload = {
    mod_log_channel_id: document.getElementById('mod-channel-input')?.value.trim(),
    anti_raid: checked('anti-raid-toggle'), automod_enabled: checked('automod-enabled'),
    automod_bad_words: checked('rule-bad-words'), automod_spam: checked('rule-spam'),
    automod_invites: checked('rule-invites'), automod_caps: checked('rule-caps'),
    automod_links: checked('rule-links'), automod_timeout_seconds: Number(document.getElementById('automod-timeout')?.value || 0),
    blocked_words: document.getElementById('blocked-words')?.value || '',
  }
  try {
    const res = await fetch(`/api/guilds/${guildId}/moderation`, { method:'POST', headers:{ 'Content-Type':'application/json','x-csrf-token':State.csrfToken }, body:JSON.stringify(payload) })
    const data = await res.json()
    showToast(data.ok ? 'Política de moderação atualizada.' : data.error || 'Não foi possível guardar.', data.ok ? 'success' : 'error')
  } catch (error) { showToast(`Erro de rede: ${error.message}`, 'error') }
}
