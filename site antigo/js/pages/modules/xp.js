import { showToast, State } from '../../app.js'

export async function renderXpModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8">
      <h2 class="text-2xl font-black text-[var(--color-text)]">XP, Níveis & Recompensas</h2>
      <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Tabela de cargos atribuídos por nível e classificação dos membros em tempo real.</p>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
      <!-- Formulário de Adicionar Recompensa -->
      <div class="ui-card p-6 rounded-[var(--radius-xl)] flex flex-col justify-between">
        <div>
          <h3 class="text-base font-bold text-[var(--color-text)] mb-2">Adicionar Level Role</h3>
          <p class="text-xs text-[var(--color-text-muted)] mb-4 font-medium">Atribui automaticamente um cargo do Discord quando o membro alcança determinado nível.</p>
          <div class="flex flex-col gap-4">
            <div>
              <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Nível Necessário</label>
              <input type="number" id="role-level-input" min="1" max="100" placeholder="ex: 5" class="ui-input w-full px-3.5 py-2.5 rounded-[var(--radius-lg)] text-xs font-mono">
            </div>
            <div>
              <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">ID do Cargo Discord</label>
              <input type="text" id="role-id-input" placeholder="ex: 1173015093693403136" class="ui-input w-full px-3.5 py-2.5 rounded-[var(--radius-lg)] text-xs font-mono">
            </div>
          </div>
        </div>
        <button onclick="window.addLevelRole('${guildId}')" class="btn-glow-brand w-full py-3 rounded-[var(--radius-lg)] text-xs font-bold mt-6 flex items-center justify-center gap-2">
          <i data-lucide="plus" class="w-4 h-4"></i>
          <span>Vincular Recompensa</span>
        </button>
      </div>

      <!-- Tabela de Level Roles Ativos -->
      <div class="lg:col-span-2 ui-card p-6 rounded-[var(--radius-xl)]">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Cargos Configurados no Servidor</h3>
        <div class="overflow-x-auto">
          <table class="w-full data-table">
            <thead>
              <tr>
                <th>Nível</th>
                <th>Cargo (Role ID)</th>
                <th class="text-right">Ação</th>
              </tr>
            </thead>
            <tbody id="level-roles-body">
              <tr><td colspan="3" class="text-center text-xs text-[var(--color-text-muted)] py-6">A carregar cargos por nível...</td></tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Top Leaderboard -->
    <div class="ui-card p-6 rounded-[var(--radius-xl)]">
      <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Top Classificação (Leaderboard)</h3>
      <div class="overflow-x-auto">
        <table class="w-full data-table">
          <thead>
            <tr>
              <th>Posição</th>
              <th>Membro (User ID)</th>
              <th>Nível Estimado</th>
              <th>XP Acumulado</th>
              <th>Mensagens</th>
            </tr>
          </thead>
          <tbody id="leaderboard-body">
            <tr><td colspan="5" class="text-center text-xs text-[var(--color-text-muted)] py-6">A carregar classificação...</td></tr>
          </tbody>
        </table>
      </div>
    </div>
  `

  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}/xp`)
    const data = await res.json()
    if (!data.ok) return showToast(data.error, 'error')

    // Renderiza Level Roles
    const rolesBody = document.getElementById('level-roles-body')
    if (rolesBody) {
      if (data.levelRoles.length === 0) {
        rolesBody.innerHTML = '<tr><td colspan="3" class="text-center text-xs text-[var(--color-text-muted)] py-6">Nenhum cargo por nível configurado. Adiciona um ao lado.</td></tr>'
      } else {
        rolesBody.innerHTML = data.levelRoles
          .map(
            (r) => `
          <tr>
            <td class="font-mono font-bold text-sm text-[var(--color-primary)]">Nível ${r.level}</td>
            <td class="font-mono text-xs text-[var(--color-text-secondary)]"><@&${r.role_id}> (${r.role_id})</td>
            <td class="text-right">
              <button onclick="window.removeLevelRole('${guildId}', ${r.level})" class="p-1.5 rounded-[var(--radius-md)] text-[var(--color-text-muted)] hover:text-[var(--color-danger)] hover:bg-[var(--color-danger)]/10 transition" title="Remover">
                <i data-lucide="trash-2" class="w-4 h-4"></i>
              </button>
            </td>
          </tr>
        `
          )
          .join('')
      }
    }

    // Renderiza Leaderboard
    const lbBody = document.getElementById('leaderboard-body')
    if (lbBody) {
      if (data.leaderboard.length === 0) {
        lbBody.innerHTML = '<tr><td colspan="5" class="text-center text-xs text-[var(--color-text-muted)] py-6">Sem atividade de chat/voz registada nesta guild.</td></tr>'
      } else {
        lbBody.innerHTML = data.leaderboard
          .map((u, idx) => {
            const lvl = Math.floor(Math.sqrt((u.xp || 0) / 100)) + 1
            const badge = idx === 0
              ? '<i data-lucide="award" class="w-4 h-4 text-[var(--color-gold)]"></i>'
              : idx === 1
                ? '<i data-lucide="medal" class="w-4 h-4 text-[var(--color-text-muted)]"></i>'
                : idx === 2
                  ? '<i data-lucide="trophy" class="w-4 h-4 text-[var(--color-gold-soft)]"></i>'
                  : `<span class="text-[var(--color-text-muted)]">#${idx + 1}</span>`
            return `
            <tr>
              <td class="font-mono font-bold text-sm ${idx < 3 ? 'text-[var(--color-gold)]' : 'text-[var(--color-text-muted)]'}">${badge}</td>
              <td class="font-mono text-xs text-[var(--color-text)]">${u.user_id}</td>
              <td><span class="px-2 py-0.5 rounded text-[11px] font-bold font-mono bg-[var(--color-primary-soft)] text-[var(--color-sky)]">Lvl ${lvl}</span></td>
              <td class="font-mono text-xs font-bold text-[var(--color-text)]">${Number(u.xp).toLocaleString()} XP</td>
              <td class="font-mono text-xs text-[var(--color-text-muted)]">${u.messages || 0} msgs</td>
            </tr>
          `
          })
          .join('')
      }
    }

    if (window.lucide) window.lucide.createIcons()
  } catch (err) {
    showToast('Falha ao carregar XP: ' + err.message, 'error')
  }
}

window.addLevelRole = async function (guildId) {
  const level = document.getElementById('role-level-input')?.value
  const role_id = document.getElementById('role-id-input')?.value.trim()

  if (!level || !role_id) return showToast('Preenche o nível e o cargo ID.', 'error')

  try {
    const res = await fetch(`/api/guilds/${guildId}/xp/roles`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': State.csrfToken,
      },
      body: JSON.stringify({ level, role_id }),
    })
    const data = await res.json()
    if (data.ok) {
      showToast(data.message, 'success')
      renderXpModule(document.getElementById('module-body'), guildId)
    } else {
      showToast(data.error || 'Erro ao vincular.', 'error')
    }
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}

window.removeLevelRole = async function (guildId, level) {
  if (!confirm(`Tens a certeza de que queres remover a recompensa de nível ${level}?`)) return

  try {
    const res = await fetch(`/api/guilds/${guildId}/xp/roles/${level}`, {
      method: 'DELETE',
      headers: { 'x-csrf-token': State.csrfToken },
    })
    const data = await res.json()
    if (data.ok) {
      showToast(data.message, 'success')
      renderXpModule(document.getElementById('module-body'), guildId)
    } else {
      showToast(data.error || 'Erro ao remover.', 'error')
    }
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}