import { showToast, State } from '../../app.js'
import { escapeHtml } from '../../utils/sanitize.js'

export async function renderGiveawaysModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8 flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-black text-[var(--color-text)]">Sorteios & Giveaways</h2>
        <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Criação, temporizadores e seleção aleatória protegida por SQLite.</p>
      </div>
      <button onclick="window.toggleCreateGiveawayModal()" class="btn-glow-brand px-5 py-2.5 rounded-[var(--radius-lg)] text-xs font-bold flex items-center gap-2">
        <i data-lucide="plus" class="w-4 h-4"></i>
        <span>Criar Novo Sorteio</span>
      </button>
    </div>

    <!-- Modal de Criação (Oculto por omissão) -->
    <div id="create-giveaway-modal" class="hidden mb-8 ui-card p-6 rounded-[var(--radius-xl)] border-l-4 border-l-[var(--color-warning)] animate-fade-in">
      <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Lançar Sorteio Oficial</h3>
      <div class="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 mb-4">
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Prémio do Sorteio</label>
          <input type="text" id="gw-prize" placeholder="ex: 1000 V-Bucks" class="ui-input w-full px-3.5 py-2.5 rounded-[var(--radius-lg)] text-xs focus:border-[var(--color-warning)] focus:outline-none">
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Canal do Discord (ID)</label>
          <input type="text" id="gw-channel" placeholder="ex: 1173015093693403136" class="ui-input w-full px-3.5 py-2.5 rounded-[var(--radius-lg)] text-xs font-mono focus:border-[var(--color-warning)] focus:outline-none">
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Duração (Minutos)</label>
          <select id="gw-duration" class="ui-input w-full px-3.5 py-2.5 rounded-[var(--radius-lg)] text-xs focus:border-[var(--color-warning)] focus:outline-none">
            <option value="1h">1 hora</option>
            <option value="6h">6 horas</option>
            <option value="12h">12 horas</option>
            <option value="1d">1 dia</option>
            <option value="2d">2 dias</option>
            <option value="3d">3 dias</option>
            <option value="7d">7 dias</option>
          </select>
        </div>
        <div>
          <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Nº de Vencedores</label>
          <input type="number" id="gw-winners" value="1" min="1" max="10" class="ui-input w-full px-3.5 py-2.5 rounded-[var(--radius-lg)] text-xs font-mono focus:border-[var(--color-warning)] focus:outline-none">
        </div>
      </div>
      <div class="flex items-center justify-end gap-3 pt-3 border-t border-[var(--color-border)]">
        <button onclick="window.toggleCreateGiveawayModal()" class="px-4 py-2 rounded-[var(--radius-lg)] text-xs font-bold text-[var(--color-text-muted)] hover:text-[var(--color-text)] transition">Cancelar</button>
        <button onclick="window.submitGiveaway('${guildId}')" class="px-5 py-2 rounded-[var(--radius-lg)] text-xs font-bold bg-[var(--color-warning)] text-white hover:bg-[var(--color-gold)] transition font-bold">Lançar no Servidor</button>
      </div>
    </div>

    <!-- Lista de Sorteios -->
    <div id="giveaways-list" class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div class="col-span-full py-12 text-center text-xs text-[var(--color-text-muted)]">A carregar sorteios...</div>
    </div>
  `

  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}/giveaways`)
    const data = await res.json()
    if (!data.ok) return showToast(data.error, 'error')

    const listEl = document.getElementById('giveaways-list')
    if (listEl) {
      if (data.giveaways.length === 0) {
        listEl.innerHTML = '<div class="col-span-full ui-card p-12 rounded-[var(--radius-xl)] text-center text-xs text-[var(--color-text-muted)]">Nenhum sorteio registado neste servidor. Carrega em "Criar Novo Sorteio" acima para lançar o primeiro prémio.</div>'
      } else {
        listEl.innerHTML = data.giveaways
          .map((g) => {
            const isEnded = g.ended === 1 || Date.now() > g.ends_at
            return `
            <div class="ui-card p-6 rounded-[var(--radius-xl)] flex flex-col justify-between border-t-2 ${isEnded ? 'border-t-[var(--color-border-strong)]' : 'border-t-[var(--color-warning)]'}">
              <div>
                <div class="flex items-center justify-between gap-2 mb-3">
                  <span class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    isEnded ? 'bg-[var(--color-surface-elevated)] text-[var(--color-text-muted)]' : 'bg-[var(--color-gold-soft)] text-[var(--color-warning)]'
                  }">
                    ${isEnded ? 'Encerrado' : '<i data-lucide="clock" class="w-3 h-3 inline-block align-middle mr-1"></i> Em Curso'}
                  </span>
                  <span class="text-xs text-[var(--color-text-muted)] font-mono">${escapeHtml(g.id)}</span>
                </div>
                <h3 class="text-lg font-black text-[var(--color-text)] mb-2">${escapeHtml(g.prize)}</h3>
                <div class="text-xs text-[var(--color-text-muted)] space-y-1 mb-4">
                  <div>Vencedores: <strong class="text-[var(--color-text)] font-mono">${g.winners}</strong></div>
                  <div>Termina/Terminou: <strong class="text-[var(--color-text-secondary)] font-mono">${new Date(g.ends_at).toLocaleString()}</strong></div>
                </div>
              </div>

              ${
                !isEnded
                  ? `
                <div class="pt-4 border-t border-[var(--color-border)] flex items-center justify-end">
                  <button onclick="window.endGiveaway('${guildId}', '${g.id}')" class="px-3.5 py-1.5 rounded-[var(--radius-md)] text-xs font-bold bg-[var(--color-danger)]/20 hover:bg-[var(--color-danger)]/30 text-[var(--color-danger)] border border-[var(--color-danger)]/30 transition">
                    Encerrar & Sortear
                  </button>
                </div>
              `
                  : ''
              }
            </div>
          `
          })
          .join('')
      }
    }
  } catch (err) {
    showToast('Falha ao carregar sorteios: ' + err.message, 'error')
  }
}

window.toggleCreateGiveawayModal = function () {
  const modal = document.getElementById('create-giveaway-modal')
  if (modal) modal.classList.toggle('hidden')
}

window.submitGiveaway = async function (guildId) {
  const prize = document.getElementById('gw-prize')?.value.trim()
  const channel_id = document.getElementById('gw-channel')?.value.trim()
  const durationKey = document.getElementById('gw-duration')?.value
  const winners = document.getElementById('gw-winners')?.value

  if (!prize || !channel_id) return showToast('Preenche o prémio e o canal.', 'error')

  try {
    const res = await fetch(`/api/guilds/${guildId}/giveaways`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': State.csrfToken,
      },
      body: JSON.stringify({ prize, channel_id, durationKey, winners }),
    })
    const data = await res.json()
    if (data.ok) {
      showToast('Sorteio criado com sucesso!', 'success')
      renderGiveawaysModule(document.getElementById('module-body'), guildId)
    } else {
      showToast(data.error || 'Erro ao criar sorteio.', 'error')
    }
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}

window.endGiveaway = async function (guildId, giveawayId) {
  if (!confirm('Tens a certeza de que queres encerrar este sorteio agora?')) return

  try {
    const res = await fetch(`/api/guilds/${guildId}/giveaways/${giveawayId}/end`, {
      method: 'POST',
      headers: { 'x-csrf-token': State.csrfToken },
    })
    const data = await res.json()
    if (data.ok) {
      showToast('Sorteio encerrado!', 'success')
      renderGiveawaysModule(document.getElementById('module-body'), guildId)
    } else {
      showToast(data.error || 'Erro ao encerrar.', 'error')
    }
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}
