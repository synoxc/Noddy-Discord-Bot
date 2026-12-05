import { showToast, State } from '../../app.js'

export async function renderSettingsModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8 flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-black text-[var(--color-text)]">Configurações Gerais</h2>
        <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Parâmetros essenciais do servidor, canais do sistema e comportamento AFK.</p>
      </div>
      <button onclick="window.saveGeneralSettings('${guildId}')" class="btn-glow-brand px-5 py-2.5 rounded-[var(--radius-xl)] text-xs font-bold flex items-center gap-2">
        <i data-lucide="save" class="w-4 h-4"></i>
        <span>Guardar Definições</span>
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <!-- Experiência visual -->
      <div class="ui-card p-6 rounded-[var(--radius-xl)] md:col-span-2 overflow-hidden relative">
        <div class="absolute -right-16 -top-20 w-56 h-56 rounded-full bg-blue-500/10 blur-3xl pointer-events-none"></div>
        <div class="relative flex flex-col md:flex-row md:items-center gap-6 justify-between">
          <div class="max-w-2xl">
            <div class="flex items-center gap-2 text-[10px] tracking-[.16em] font-black text-blue-400 mb-3"><i data-lucide="sparkles" class="w-4 h-4"></i> NODI VISUAL UI</div>
            <h3 class="text-lg font-black text-[var(--color-text)]">Interfaces dinâmicas nos comandos</h3>
            <p class="text-xs text-[var(--color-text-muted)] mt-2 leading-relaxed">Gera uma imagem personalizada com os dados reais do membro e do servidor. O texto acessível continua sempre presente e os botões permanecem componentes oficiais do Discord.</p>
          </div>
          <button id="visual-ui-toggle" type="button" aria-pressed="true" onclick="window.toggleVisualUiSetting(this)" class="nodi-setting-toggle is-on shrink-0">
            <span><i></i></span><b>Ativado</b>
          </button>
        </div>
        <div class="relative grid grid-cols-1 sm:grid-cols-3 gap-3 mt-6 text-xs">
          <div class="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"><i data-lucide="image" class="w-4 h-4 text-blue-400 mb-2"></i><b class="block">PNG automático</b><span class="text-[var(--color-text-muted)] text-[10px]">HTML + Puppeteer + Sharp</span></div>
          <div class="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"><i data-lucide="layers" class="w-4 h-4 text-violet-400 mb-2"></i><b class="block">Cache inteligente</b><span class="text-[var(--color-text-muted)] text-[10px]">Menos CPU e respostas rápidas</span></div>
          <div class="rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-4"><i data-lucide="accessibility" class="w-4 h-4 text-emerald-400 mb-2"></i><b class="block">Acessível</b><span class="text-[var(--color-text-muted)] text-[10px]">Fallback textual permanente</span></div>
        </div>
        <div class="relative mt-6 grid grid-cols-1 lg:grid-cols-[1fr_.8fr] gap-5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label class="text-xs font-bold text-[var(--color-text-secondary)]">Cor principal
              <span class="mt-2 flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3"><input id="visual-primary" type="color" value="#1685ff" class="w-10 h-10 rounded-xl border-0 bg-transparent cursor-pointer"><code id="visual-primary-label" class="text-[11px]">#1685FF</code></span>
            </label>
            <label class="text-xs font-bold text-[var(--color-text-secondary)]">Cor de destaque
              <span class="mt-2 flex items-center gap-3 rounded-2xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3"><input id="visual-accent" type="color" value="#ffd43b" class="w-10 h-10 rounded-xl border-0 bg-transparent cursor-pointer"><code id="visual-accent-label" class="text-[11px]">#FFD43B</code></span>
            </label>
            <label class="text-xs font-bold text-[var(--color-text-secondary)]">Estilo
              <select id="visual-style" class="ui-select text-xs mt-2"><option value="playful">Noddy divertido</option><option value="night">Noddy noturno</option><option value="clean">Noddy minimalista</option></select>
            </label>
            <label class="text-xs font-bold text-[var(--color-text-secondary)]">Mascote
              <select id="visual-mascot" class="ui-select text-xs mt-2"><option value="auto">Automática por comando</option><option value="happy">Feliz</option><option value="cool">Óculos</option><option value="king">Rei</option><option value="shield">Escudo</option><option value="laptop">Computador</option><option value="wave">A acenar</option><option value="zen">Zen</option></select>
            </label>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] sm:col-span-2">Quantidade de informação
              <select id="visual-density" class="ui-select text-xs mt-2"><option value="compact">Compacta</option><option value="balanced">Equilibrada</option><option value="showcase">Destaque visual</option></select>
            </label>
          </div>
          <div id="visual-live-preview" class="min-h-[230px] rounded-[28px] overflow-hidden relative border border-white/10 p-5 flex flex-col justify-between" style="background:linear-gradient(145deg,#1685ff,#0754d8)">
            <div class="relative z-10"><span class="text-[9px] tracking-[.18em] font-black text-white/70">PREVIEW DO SERVIDOR</span><h4 class="text-2xl font-black text-white mt-2">Olá! Eu sou o Noddy.</h4><p class="text-xs text-white/75 mt-2 max-w-[70%]">Os comandos vão usar a identidade escolhida aqui.</p></div>
            <div class="relative z-10 flex gap-2"><span class="px-3 py-2 rounded-xl bg-white/15 text-[10px] font-bold text-white">/comunidade</span><span id="visual-preview-accent" class="px-3 py-2 rounded-xl text-[10px] font-black text-slate-900" style="background:#ffd43b">DINÂMICO</span></div>
            <img id="visual-preview-mascot" src="/img/emotes/happy.png" alt="Noddy" class="absolute right-[-8px] bottom-[-4px] w-36 drop-shadow-2xl">
            <div class="absolute inset-0 opacity-20" style="background:radial-gradient(circle at 85% 10%,white,transparent 38%)"></div>
          </div>
        </div>
      </div>

      <!-- Sistema AFK -->
      <div class="ui-card p-6 rounded-[var(--radius-xl)]">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-2">Canal de Voz AFK</h3>
        <p class="text-xs text-[var(--color-text-muted)] mb-4">Move membros ausentes automaticamente para libertar as salas de jogos.</p>
        <div class="space-y-4">
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">ID do Canal de Voz AFK</label>
            <input type="text" id="afk-channel" placeholder="ex: 1173015093693403136" class="ui-input text-xs font-mono">
          </div>
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Tempo de Inatividade</label>
            <select id="afk-delay" class="ui-select text-xs">
              <option value="60000">1 Minuto</option>
              <option value="300000">5 Minutos (Padrão)</option>
              <option value="600000">10 Minutos</option>
              <option value="900000">15 Minutos</option>
              <option value="1800000">30 Minutos</option>
            </select>
          </div>
        </div>
      </div>

      <!-- Resumo de Canais Mapeados -->
      <div class="ui-card p-6 rounded-[var(--radius-xl)]">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Canais Associados na Base de Dados</h3>
        <div class="space-y-3 text-xs" id="summary-channels">
          <div class="flex justify-between py-2 border-b border-[var(--color-border)]">
            <span class="text-[var(--color-text-muted)]">Moderação Logs:</span>
            <span id="sum-mod" class="font-mono text-[var(--color-text)]">Não configurado</span>
          </div>
          <div class="flex justify-between py-2 border-b border-[var(--color-border)]">
            <span class="text-[var(--color-text-muted)]">Categoria Tickets:</span>
            <span id="sum-ticket" class="font-mono text-[var(--color-text)]">Não configurado</span>
          </div>
          <div class="flex justify-between py-2 border-b border-[var(--color-border)]">
            <span class="text-[var(--color-text-muted)]">Canal Sorteios:</span>
            <span id="sum-gw" class="font-mono text-[var(--color-text)]">Não configurado</span>
          </div>
          <div class="flex justify-between py-2 border-b border-[var(--color-border)]">
            <span class="text-[var(--color-text-muted)]">Respostas IA:</span>
            <span id="sum-ai" class="font-mono text-[var(--color-text)]">Não configurado</span>
          </div>
        </div>
      </div>
    </div>
  `

  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}/settings`)
    const data = await res.json()
    if (data.ok) {
      const afkCh = document.getElementById('afk-channel')
      const afkDel = document.getElementById('afk-delay')
      if (afkCh) afkCh.value = data.settings.afk_channel_id || ''
      if (afkDel) afkDel.value = String(data.settings.afk_delay_ms || 300000)
      const visualToggle = document.getElementById('visual-ui-toggle')
      if (visualToggle) window.setVisualUiToggle(visualToggle, data.settings.visual_ui_enabled !== false)
      const visualPrimary = document.getElementById('visual-primary')
      const visualAccent = document.getElementById('visual-accent')
      const visualStyle = document.getElementById('visual-style')
      const visualMascot = document.getElementById('visual-mascot')
      const visualDensity = document.getElementById('visual-density')
      if (visualPrimary) visualPrimary.value = data.settings.visual_ui_primary_color || '#1685FF'
      if (visualAccent) visualAccent.value = data.settings.visual_ui_accent_color || '#FFD43B'
      if (visualStyle) visualStyle.value = data.settings.visual_ui_style || 'playful'
      if (visualMascot) visualMascot.value = data.settings.visual_ui_mascot || 'auto'
      if (visualDensity) visualDensity.value = data.settings.visual_ui_density || 'balanced'
      window.updateVisualUiPreview()

      const sMod = document.getElementById('sum-mod')
      const sTicket = document.getElementById('sum-ticket')
      const sGw = document.getElementById('sum-gw')
      const sAi = document.getElementById('sum-ai')
      if (sMod) sMod.textContent = data.settings.mod_log_channel_id || 'Não configurado'
      if (sTicket) sTicket.textContent = data.settings.ticket_category_id || 'Não configurado'
      if (sGw) sGw.textContent = data.settings.giveaways_channel_id || 'Não configurado'
      if (sAi) sAi.textContent = data.settings.ai_reply_channel_id || 'Não configurado'
    }
  } catch (err) {
    showToast('Falha ao carregar configurações: ' + err.message, 'error')
  }

  for (const id of ['visual-primary', 'visual-accent', 'visual-style', 'visual-mascot', 'visual-density']) {
    document.getElementById(id)?.addEventListener('input', window.updateVisualUiPreview)
    document.getElementById(id)?.addEventListener('change', window.updateVisualUiPreview)
  }
}

window.updateVisualUiPreview = function () {
  const primary = document.getElementById('visual-primary')?.value || '#1685ff'
  const accent = document.getElementById('visual-accent')?.value || '#ffd43b'
  const style = document.getElementById('visual-style')?.value || 'playful'
  const mascot = document.getElementById('visual-mascot')?.value || 'auto'
  const preview = document.getElementById('visual-live-preview')
  const mascotImage = document.getElementById('visual-preview-mascot')
  const mascotFile = mascot === 'auto' ? 'happy' : mascot
  const dark = style === 'night' ? '#08142f' : primary
  if (preview) preview.style.background = style === 'clean' ? `linear-gradient(145deg,#f8fbff,${primary}55)` : `linear-gradient(145deg,${dark},${primary})`
  if (mascotImage) mascotImage.src = `/img/emotes/${mascotFile}.png`
  const accentChip = document.getElementById('visual-preview-accent')
  if (accentChip) accentChip.style.background = accent
  const primaryLabel = document.getElementById('visual-primary-label')
  const accentLabel = document.getElementById('visual-accent-label')
  if (primaryLabel) primaryLabel.textContent = primary.toUpperCase()
  if (accentLabel) accentLabel.textContent = accent.toUpperCase()
}

window.setVisualUiToggle = function (button, enabled) {
  button.setAttribute('aria-pressed', String(enabled))
  button.classList.toggle('is-on', enabled)
  const label = button.querySelector('b')
  if (label) label.textContent = enabled ? 'Ativado' : 'Desativado'
}

window.toggleVisualUiSetting = function (button) {
  window.setVisualUiToggle(button, button.getAttribute('aria-pressed') !== 'true')
}

window.saveGeneralSettings = async function (guildId) {
  const afk_channel_id = document.getElementById('afk-channel')?.value.trim()
  const afk_delay_ms = document.getElementById('afk-delay')?.value
  const visual_ui_enabled = document.getElementById('visual-ui-toggle')?.getAttribute('aria-pressed') !== 'false'
  const visual_ui_primary_color = document.getElementById('visual-primary')?.value
  const visual_ui_accent_color = document.getElementById('visual-accent')?.value
  const visual_ui_style = document.getElementById('visual-style')?.value
  const visual_ui_mascot = document.getElementById('visual-mascot')?.value
  const visual_ui_density = document.getElementById('visual-density')?.value

  try {
    const res = await fetch(`/api/guilds/${guildId}/settings`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': State.csrfToken,
      },
      body: JSON.stringify({ afk_channel_id, afk_delay_ms, visual_ui_enabled, visual_ui_primary_color, visual_ui_accent_color, visual_ui_style, visual_ui_mascot, visual_ui_density }),
    })
    const data = await res.json()
    if (data.ok) showToast('Definições gerais guardadas!', 'success')
    else showToast(data.error || 'Erro ao guardar.', 'error')
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}
