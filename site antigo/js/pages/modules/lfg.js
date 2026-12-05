import { showToast, State } from '../../app.js'

export async function renderLfgModule(container, guildId) {
  container.innerHTML = `
    <div class="mb-8">
      <h2 class="text-2xl font-black text-[var(--color-text)]">LFG (Looking For Group)</h2>
      <p class="text-xs text-[var(--color-text-muted)] mt-1 font-medium">Configuração de anúncios de equipa rápidos para jogos competitivos.</p>
    </div>

    <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div class="ui-card p-6">
        <h3 class="text-base font-bold text-[var(--color-text)] mb-2">Jogos Pré-Configurados</h3>
        <p class="text-xs text-[var(--color-text-muted)] mb-4">Modais nativos de 4 a 5 campos para preenchimento ágil no Discord.</p>

        <div class="space-y-3">
          <div class="p-3.5 rounded-[var(--radius-xl)] bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-between">
            <div class="flex items-center gap-3">
              <i data-lucide="target" class="text-lg text-[var(--color-text-secondary)]" aria-hidden="true"></i>
              <div>
                <div class="text-xs font-bold text-[var(--color-text)]">VALORANT</div>
                <div class="text-[11px] text-[var(--color-text-muted)]">Rank, Função, Código da Sala</div>
              </div>
            </div>
            <span class="text-[10px] font-bold text-[var(--color-success)] bg-[var(--color-success)]/15 px-2 py-0.5 rounded">Ativo</span>
          </div>

          <div class="p-3.5 rounded-[var(--radius-xl)] bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-between">
            <div class="flex items-center gap-3">
              <i data-lucide="football" class="text-lg text-[var(--color-text-secondary)]" aria-hidden="true"></i>
              <div>
                <div class="text-xs font-bold text-[var(--color-text)]">EA Sports FC 26</div>
                <div class="text-[11px] text-[var(--color-text-muted)]">Modo Clubs / Ultimate Team</div>
              </div>
            </div>
            <span class="text-[10px] font-bold text-[var(--color-success)] bg-[var(--color-success)]/15 px-2 py-0.5 rounded">Ativo</span>
          </div>

          <div class="p-3.5 rounded-[var(--radius-xl)] bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-between">
            <div class="flex items-center gap-3">
              <i data-lucide="plane" class="text-lg text-[var(--color-text-secondary)]" aria-hidden="true"></i>
              <div>
                <div class="text-xs font-bold text-[var(--color-text)]">Fortnite</div>
                <div class="text-[11px] text-[var(--color-text-muted)]">Battle Royale, Zero Build, Ranqueado</div>
              </div>
            </div>
            <span class="text-[10px] font-bold text-[var(--color-success)] bg-[var(--color-success)]/15 px-2 py-0.5 rounded">Ativo</span>
          </div>

          <div class="p-3.5 rounded-[var(--radius-xl)] bg-[var(--color-surface)] border border-[var(--color-border)] flex items-center justify-between">
            <div class="flex items-center gap-3">
              <i data-lucide="box" class="text-lg text-[var(--color-text-secondary)]" aria-hidden="true"></i>
              <div>
                <div class="text-xs font-bold text-[var(--color-text)]">Roblox</div>
                <div class="text-[11px] text-[var(--color-text-muted)]">Nome da Experiência / Servidor VIP</div>
              </div>
            </div>
            <span class="text-[10px] font-bold text-[var(--color-success)] bg-[var(--color-success)]/15 px-2 py-0.5 rounded">Ativo</span>
          </div>
        </div>
      </div>

      <div class="ui-card-elevated p-6 flex flex-col justify-between">
        <div>
          <h3 class="text-base font-bold text-[var(--color-text)] mb-2">Criação Dinâmica de Voz</h3>
          <p class="text-xs text-[var(--color-text-muted)] mb-4">Ao usar <code class="text-[var(--color-sky)]">/lfg</code>, o bot pode criar automaticamente uma sala de voz temporária Duo ou Squad.</p>
          <div class="p-4 rounded-[var(--radius-xl)] bg-[var(--color-sky)]/10 border border-[var(--color-sky)]/20 text-xs text-[var(--color-sky)] font-medium leading-relaxed flex items-start gap-2">
            <i data-lucide="info" class="flex-shrink-0 mt-0.5" aria-hidden="true"></i>
            <span>Salas são criadas com <code class="font-bold">userLimit</code> restrito (2 para Duo, 5 para Squad) e eliminadas automaticamente quando os jogadores saem para manter o servidor limpo.</span>
          </div>
        </div>
      </div>
    </div>
  `
  if (window.lucide) window.lucide.createIcons()
}
