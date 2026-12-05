import { showToast, State } from '../../app.js'

export async function renderAiModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8 flex items-center justify-between">
      <div>
        <h2 class="text-2xl font-black text-[var(--color-text)]">Noddy Intelligence</h2>
        <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Escolhe o cérebro, a personalidade e o canal. As ações administrativas continuam a exigir confirmação.</p>
      </div>
      <button onclick="window.saveAi('${guildId}')" class="btn-glow-brand px-5 py-2.5 rounded-[var(--radius-lg)] text-xs font-bold flex items-center gap-2">
        <i data-lucide="save" class="w-4 h-4"></i>
        <span>Guardar IA</span>
      </button>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="ui-card p-6 rounded-[var(--radius-xl)]">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Motor & Modelo Neural</h3>
        <div class="space-y-4">
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Modelo de IA Principal</label>
            <select id="ai-model-select" class="ui-select w-full px-3.5 py-2.5 text-xs">
              <option value="auto">Automático — melhor motor disponível</option>
              <option value="groq">Groq — GPT-OSS 120B (velocidade + ferramentas)</option>
              <option value="gemini">Google — Gemini 3.8 Flash</option>
              <option value="nvidia">NVIDIA NIM — Mistral Large 4</option>
              <option value="openai">OpenAI — GPT-4o Mini</option>
            </select>
          </div>
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Canal de Registo de Respostas (ID)</label>
            <input type="text" id="ai-channel-input" placeholder="ex: 1173015093693403136" class="ui-input w-full px-3.5 py-2.5 text-xs font-mono">
          </div>
        </div>
      </div>

      <div class="ui-card p-6 rounded-[var(--radius-xl)]">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-4">Personalidade & Comportamento</h3>
        <div class="space-y-4">
          <div>
            <label class="text-xs font-bold text-[var(--color-text-secondary)] block mb-1">Estilo do Assistente</label>
            <select id="ai-persona-select" class="ui-select w-full px-3.5 py-2.5 text-xs">
              <option value="gamer"><i data-lucide="gamepad-2" class="w-4 h-4 inline mr-2"></i>Noddy Gamer (descontraído e ligado à comunidade)</option>
              <option value="formal"><i data-lucide="briefcase" class="w-4 h-4 inline mr-2"></i>Suporte Moderado (Formal, conciso e profissional)</option>
              <option value="creative"><i data-lucide="wand-2" class="w-4 h-4 inline mr-2"></i>Criativo (Respostas detalhadas e formatadas)</option>
            </select>
          </div>
          <div class="p-3.5 rounded-[var(--radius-lg)] bg-[var(--color-surface-alt)] border border-[var(--color-border)] text-[11px] text-[var(--color-text-muted)] leading-relaxed">
            <i data-lucide="message-square" class="w-4 h-4 inline mr-1"></i>Usa <code class="text-[var(--color-text)]">/assistente</code>. O Noddy mostra um preview antes de qualquer ação administrativa e nunca expõe as chaves dos fornecedores.
          </div>
        </div>
      </div>
    </div>
  `

  if (window.lucide) window.lucide.createIcons()

  try {
    const res = await fetch(`/api/guilds/${guildId}/ai`)
    const data = await res.json()
    if (data.ok) {
      const chInput = document.getElementById('ai-channel-input')
      const modelSelect = document.getElementById('ai-model-select')
      const personaSelect = document.getElementById('ai-persona-select')
      if (chInput) chInput.value = data.settings.ai_reply_channel_id || ''
      if (modelSelect) modelSelect.value = data.settings.ai_model || 'groq'
      if (personaSelect) personaSelect.value = data.settings.ai_persona || 'gamer'
      const cards = Object.entries(data.providers || {}).map(([name, ready]) => `<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold ${ready ? 'text-[#22C55E]' : 'text-[var(--color-text-muted)]'}"><i class="w-1.5 h-1.5 rounded-full ${ready ? 'bg-[#22C55E]' : 'bg-slate-500'}"></i>${name.toUpperCase()}</span>`).join('')
      const panel = container.querySelector('.grid')
      if (panel) panel.insertAdjacentHTML('beforebegin', `<div class="ui-card p-3 mb-5 flex flex-wrap items-center gap-1"><span class="text-[10px] font-bold text-[var(--color-text-muted)] mr-2">MOTORES LIGADOS</span>${cards}</div>`)
    }
  } catch (err) {
    showToast('Falha ao carregar IA: ' + err.message, 'error')
  }
}

window.saveAi = async function (guildId) {
  const ai_reply_channel_id = document.getElementById('ai-channel-input')?.value.trim()
  const ai_model = document.getElementById('ai-model-select')?.value
  const ai_persona = document.getElementById('ai-persona-select')?.value

  try {
    const res = await fetch(`/api/guilds/${guildId}/ai`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-csrf-token': State.csrfToken,
      },
      body: JSON.stringify({ ai_reply_channel_id, ai_model, ai_persona }),
    })
    const data = await res.json()
    if (data.ok) showToast('Definições de IA guardadas com sucesso!', 'success')
    else showToast(data.error || 'Erro ao guardar.', 'error')
  } catch (err) {
    showToast('Erro de rede: ' + err.message, 'error')
  }
}
