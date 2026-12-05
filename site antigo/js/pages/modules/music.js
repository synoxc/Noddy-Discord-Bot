import { showToast, State } from '../../app.js'

export async function renderMusicModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8 flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-black text-[var(--color-text)]">Música & Voz</h2>
        <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Definições de áudio HQ, retenção e privacidade de chamadas.</p>
      </div>
      <button onclick="window.saveMusic('${guildId}')" class="btn-primary px-5 py-2.5 rounded-[var(--radius-lg)] text-xs font-bold flex items-center gap-2">
        <i data-lucide="save" class="w-4 h-4"></i>
        <span>Guardar Áudio</span>
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="ui-card p-6">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Definições de Reprodução</h3>
        <div class="space-y-4">
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Volume Padrão</label>
            <div class="flex items-center gap-4">
              <input type="range" id="music-vol" min="10" max="150" value="100" class="flex-1 accent-[var(--color-primary)]">
              <span id="vol-display" class="text-sm font-mono font-bold w-12 text-right text-[var(--color-text)]">100%</span>
            </div>
          </div>
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Cargo DJ (Opcional)</label>
            <input type="text" id="dj-role" placeholder="ex: 1173015093693403136" class="ui-input w-full text-xs font-mono">
          </div>
        </div>
      </div>

      <div class="ui-card p-6">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Privacidade & Retenção de Voz</h3>
        <div class="space-y-4">
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Política de Retenção de Transcrições</label>
            <select id="voice-retention" class="ui-select w-full text-xs">
              <option value="0">Desativada (0 dias - Nunca armazena)</option>
              <option value="7">7 Dias de Retenção</option>
              <option value="15">15 Dias de Retenção</option>
              <option value="30">30 Dias de Retenção (Máximo)</option>
            </select>
          </div>
          <div class="p-3.5 rounded-[var(--radius-lg)] bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[11px] text-[var(--color-text-muted)] leading-relaxed flex items-start gap-2">
            <i data-lucide="shield" class="w-4 h-4 mt-0.5 flex-shrink-0 text-[var(--color-primary)]"></i>
            <span>O Nodi protege a privacidade de voz: qualquer membro pode usar <code class="text-[var(--color-sky)]">/audio apagar-os-meus-dados</code> para eliminar as suas transcrições.</span>
          </div>
        </div>
      </div>
    </div>
  `

  if (window.lucide) window.lucide.createIcons()

  const volSlider = document.getElementById('music-vol')
  const volDisplay = document.getElementById('vol-display')
  if (volSlider && volDisplay) {
    volSlider.addEventListener('input', (e) => {
      volDisplay.textContent = `${e.target.value}%`
    })
  }

  try {
    const res = await fetch(`/api/guilds/${guildId}/music`)
    const data = await res.json()
    if (data.ok) {
      if (volSlider) volSlider.value = data.settings.default_volume || 100
      if (volDisplay) volDisplay.textContent = `${data.settings.default_volume || 100}%`
      const retSelect = document.getElementById('voice-retention')
      if (retSelect) retSelect.value = String(data.settings.voice_retention_days || 0)
      const djInput = document.getElementById('dj-role')
      if (djInput) djInput.value = data.settings.dj_role_id || ''
    }
  } catch (err) {
    showToast('Falha ao carregar definições de áudio: ' + err.message, 'error')
  }
}

window.saveMusic = async function (guildId) {
  const default_volume = document.getElementById('music-vol')?.value
  const voice_retention_days = document.getElementById('voice-retention')?.value
  const dj_role_id = document.getElementById('dj-role')?.value.trim()

  try {
    const res = await fetch(`/api/guilds/${guildId}/music`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': State.csrfToken,
      },
      body: JSON.stringify({ default_volume, voice_retention_days, dj_role_id }),
    })
    const data = await res.json()
    if (data.ok) showToast('Definições de música guardadas!', 'success')
    else showToast(data.error || 'Erro ao guardar.', 'error')
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}
