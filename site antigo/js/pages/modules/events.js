import { showToast, State } from '../../app.js'
import { escapeHtml } from '../../utils/sanitize.js'

export async function renderEventsModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8 flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-black">Eventos & Torneios</h2>
        <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Agendamento de competições, vagas limitadas e inscrições interativas.</p>
      </div>
      <button onclick="window.toggleCreateEventModal()" class="btn-glow-brand px-5 py-2.5 rounded-[var(--radius-xl)] text-xs font-bold flex items-center gap-2">
        <i data-lucide="plus" class="w-4 h-4"></i>
        <span>Agendar Torneio</span>
      </button>
    </div>

    <!-- Modal de Criação de Evento -->
    <div id="create-event-modal" class="hidden mb-8 ui-card p-6 rounded-[var(--radius-xl)] border-l-4 border-l-[var(--color-success)] animate-fade-in">
      <h3 class="text-base font-bold mb-4">Novo Torneio Comunitário</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Jogo</label>
          <input type="text" id="ev-game" placeholder="ex: Valorant, FC 26" class="ui-input">
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Título do Evento</label>
          <input type="text" id="ev-name" placeholder="ex: Taça XPK 5v5" class="ui-input">
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Data & Hora</label>
          <input type="text" id="ev-date" placeholder="ex: Sábado, 21h00" class="ui-input">
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Prémio (Opcional)</label>
          <input type="text" id="ev-prize" placeholder="ex: 50€ ou Cargo Campeão" class="ui-input">
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Vagas Máximas</label>
          <input type="number" id="ev-slots" value="16" min="0" class="ui-input font-mono">
        </div>
      </div>
      <div class="flex items-center justify-end gap-3 pt-3 border-t border-[var(--color-border)]">
        <button onclick="window.toggleCreateEventModal()" class="px-4 py-2 rounded-[var(--radius-xl)] text-xs font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition">Cancelar</button>
        <button onclick="window.submitEvent('${guildId}')" class="px-5 py-2 rounded-[var(--radius-xl)] text-xs font-bold bg-[var(--color-success)] text-white hover:bg-[var(--color-success)]/90 transition font-bold">Publicar Evento</button>
      </div>
    </div>

    <!-- Grid de Eventos -->
    <div id="events-grid" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div class="col-span-full py-12 text-center text-xs text-[var(--color-text-muted)]">A carregar eventos...</div>
    </div>
  `

  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}/events`)
    const data = await res.json()
    if (!data.ok) return showToast(data.error, 'error')

    const gridEl = document.getElementById('events-grid')
    if (gridEl) {
      if (data.events.length === 0) {
        gridEl.innerHTML = '<div class="col-span-full ui-card p-12 rounded-[var(--radius-xl)] text-center text-xs text-[var(--color-text-muted)]">Nenhum torneio ou evento agendado. Cria um torneio no botão acima.</div>'
      } else {
        gridEl.innerHTML = data.events
          .map(
            (e) => `
          <div class="ui-card ui-card-interactive p-6 rounded-[var(--radius-xl)] flex flex-col justify-between border-t-2 border-t-[var(--color-success)]">
            <div>
              <div class="flex items-center justify-between gap-2 mb-3">
                <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[var(--color-success)]/15 text-[var(--color-success)]">
                  ${escapeHtml(e.game)}
                </span>
                <span class="text-xs text-[var(--color-text-muted)] font-mono">${escapeHtml(e.date_text || 'Em breve')}</span>
              </div>
              <h3 class="text-lg font-black mb-2">${escapeHtml(e.name)}</h3>
              <p class="text-xs text-[var(--color-text-muted)] mb-4">${escapeHtml(e.description || 'Sem descrição')}</p>
              ${e.prize ? `<div class="text-xs text-[var(--color-warning)] font-bold mb-2 flex items-center gap-1"><i data-lucide="trophy" class="w-3 h-3"></i> Prémio: ${escapeHtml(e.prize)}</div>` : ''}
            </div>

            <div class="pt-4 border-t border-[var(--color-border)] flex items-center justify-between text-xs">
              <span class="text-[var(--color-text-muted)]">Vagas: <strong>${e.slots ? e.slots : 'Ilimitadas'}</strong></span>
              <button onclick="window.deleteEvent('${guildId}', '${e.id}')" class="text-[var(--color-text-muted)] hover:text-[var(--color-danger)] transition p-1" title="Apagar">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </div>
          </div>
        `
          )
          .join('')
      }
      if (window.lucide) window.lucide.createIcons()
    }
  } catch (err) {
    showToast('Falha ao carregar eventos: ' + err.message, 'error')
  }
}

window.toggleCreateEventModal = function () {
  const modal = document.getElementById('create-event-modal')
  if (modal) modal.classList.toggle('hidden')
}

window.submitEvent = async function (guildId) {
  const game = document.getElementById('ev-game')?.value.trim()
  const name = document.getElementById('ev-name')?.value.trim()
  const dateText = document.getElementById('ev-date')?.value.trim()
  const prize = document.getElementById('ev-prize')?.value.trim()
  const slots = document.getElementById('ev-slots')?.value

  if (!game || !name) return showToast('Preenche o jogo e o nome do torneio.', 'error')

  try {
    const res = await fetch(`/api/guilds/${guildId}/events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': State.csrfToken,
      },
      body: JSON.stringify({ game, name, dateText, prize, slots }),
    })
    const data = await res.json()
    if (data.ok) {
      showToast('Evento criado com sucesso!', 'success')
      renderEventsModule(document.getElementById('module-body'), guildId)
    } else {
      showToast(data.error || 'Erro ao criar evento.', 'error')
    }
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}

window.deleteEvent = async function (guildId, id) {
  if (!confirm('Desejas apagar este evento?')) return
  try {
    const res = await fetch(`/api/guilds/${guildId}/events/${id}`, {
      method: 'DELETE',
      headers: { 'x-csrf-token': State.csrfToken },
    })
    const data = await res.json()
    if (data.ok) {
      showToast('Evento removido.', 'success')
      renderEventsModule(document.getElementById('module-body'), guildId)
    }
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}
