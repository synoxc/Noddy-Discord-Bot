import { showToast, State } from '../../app.js'
import { escapeHtml } from '../../utils/sanitize.js'

export async function renderTicketsModule(container, guildId) {
  container.innerHTML = `
    <div class="nodi-module-hero mb-7">
      <div><span class="nodi-module-kicker"><i></i> SUPORTE HÍBRIDO</span><h2>O Noddy responde.<br>A equipa assume quando precisa.</h2><p>Respostas rápidas para dúvidas simples, com passagem imediata para uma pessoa quando o caso exige decisão humana.</p></div>
      <div class="nodi-shield-visual"><i data-lucide="messages-square"></i><span>IA SEM<br>PERMISSÕES</span></div>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-7">
      <section class="ui-card p-6">
        <div class="flex items-start justify-between gap-5"><div><h3 class="text-base font-extrabold">Assistente dentro dos tickets</h3><p class="text-xs text-[var(--color-text-muted)] mt-2 leading-relaxed">Responde a perguntas, explica processos e recolhe contexto. Nunca pode apagar canais, banir, criar cargos ou alterar o servidor.</p></div><label class="nodi-master-toggle"><input id="ai-ticket-enabled" type="checkbox"><span><i></i></span></label></div>
        <div class="mt-5 p-4 rounded-2xl border border-[#34D399]/20 bg-[#34D399]/5 flex gap-3"><i data-lucide="lock-keyhole" class="w-5 h-5 text-[#34D399] flex-shrink-0"></i><p class="text-[11px] text-[var(--color-text-secondary)] leading-relaxed"><strong class="text-[var(--color-text)]">Barreira de segurança:</strong> o assistente recebe sempre acesso de membro normal, mesmo que quem pergunta seja administrador.</p></div>
        <label class="mt-5 flex items-center gap-3 text-xs cursor-pointer"><input id="ai-ticket-handoff" type="checkbox" class="w-4 h-4 accent-[#2563EB]"><span>Parar de responder assim que um membro da equipa assumir o ticket</span></label>
      </section>
      <section class="ui-card p-6">
        <h3 class="text-base font-extrabold">Destino dos novos tickets</h3><p class="text-xs text-[var(--color-text-muted)] mt-2 mb-5">Categoria privada onde os canais de atendimento são criados.</p>
        <label class="text-xs font-bold block mb-1.5">ID da categoria Discord</label><input id="ticket-cat-input" class="ui-input w-full text-xs font-mono" placeholder="ex: 12093481029384729">
        <button onclick="window.saveTickets('${guildId}')" class="btn-primary w-full mt-5 py-3 text-xs"><i data-lucide="save" class="w-4 h-4"></i>Guardar sistema de tickets</button>
      </section>
    </div>

    <section class="ui-card p-5 sm:p-6"><div class="flex items-center justify-between mb-4"><div><h3 class="text-base font-extrabold">Atendimentos registados</h3><p class="text-[11px] text-[var(--color-text-muted)] mt-1">Histórico de abertura, responsável e estado.</p></div><span id="ticket-count" class="badge-pill">0 tickets</span></div><div id="tickets-body" class="space-y-2"><p class="nodi-empty">A carregar…</p></div></section>`
  window.lucide?.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}/tickets`)
    const data = await res.json()
    if (!data.ok) return showToast(data.error, 'error')
    document.getElementById('ticket-cat-input').value = data.settings.ticket_category_id || ''
    document.getElementById('ai-ticket-enabled').checked = Boolean(data.settings.ai_ticket_enabled)
    document.getElementById('ai-ticket-handoff').checked = Boolean(data.settings.ai_ticket_handoff)
    document.getElementById('ticket-count').textContent = `${data.tickets.length} tickets`
    const body = document.getElementById('tickets-body')
    body.innerHTML = data.tickets.length ? data.tickets.map((ticket) => `<div class="nodi-log-row"><span class="nodi-log-badge">${escapeHtml(ticket.kind || 'suporte')}</span><p><strong>${ticket.closed_at ? 'Fechado' : 'Aberto'}</strong> por ${escapeHtml(ticket.opener_id)}${ticket.claimed_by ? ` · equipa: ${escapeHtml(ticket.claimed_by)}` : ' · ainda sem responsável'}</p><time>${new Date(ticket.created_at).toLocaleString('pt-PT')}</time></div>`).join('') : '<p class="nodi-empty">Ainda não existem tickets neste servidor.</p>'
  } catch (error) { showToast(`Falha ao carregar tickets: ${error.message}`, 'error') }
}

window.saveTickets = async function (guildId) {
  const payload = {
    ticket_category_id: document.getElementById('ticket-cat-input')?.value.trim(),
    ai_ticket_enabled: Boolean(document.getElementById('ai-ticket-enabled')?.checked),
    ai_ticket_handoff: Boolean(document.getElementById('ai-ticket-handoff')?.checked),
  }
  try {
    const res = await fetch(`/api/guilds/${guildId}/tickets`, { method:'POST', headers:{'Content-Type':'application/json','x-csrf-token':State.csrfToken}, body:JSON.stringify(payload) })
    const data = await res.json()
    showToast(data.ok ? 'Sistema de tickets atualizado.' : data.error || 'Não foi possível guardar.', data.ok ? 'success' : 'error')
  } catch (error) { showToast(`Erro de rede: ${error.message}`, 'error') }
}
