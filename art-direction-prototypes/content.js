const previews = {
  moderation: {
    eyebrow: '/moderar + AutoMod',
    title: 'Proteção com contexto, não apenas castigo.',
    copy: 'O Noddy deteta spam, linguagem bloqueada, convites, links e abuso de maiúsculas. Remove a mensagem, avisa a pessoa em privado e deixa um registo para a equipa.',
    status: 'Mensagem removida · membro avisado · registo criado',
    steps: ['Detetar', 'Explicar', 'Registar'],
  },
  support: {
    eyebrow: '/suporte abrir',
    title: 'Um ticket começa com resposta e termina com uma pessoa.',
    copy: 'No ticket, o Noddy pode orientar dúvidas simples. Não pode apagar canais, banir membros nem alterar permissões; quando é necessária uma ação, passa o contexto à equipa.',
    status: 'Modo seguro · apenas orientação · handoff disponível',
    steps: ['Perguntar', 'Orientar', 'Passar à equipa'],
  },
  server: {
    eyebrow: '/servidor analisar',
    title: 'O servidor inteiro, legível antes de mudar.',
    copy: 'Analisa estrutura, auditoria, convites e banimentos. Para mudanças maiores, mostra um plano e exige as permissões e confirmações certas antes de executar.',
    status: 'Análise pronta · nenhuma alteração executada',
    steps: ['Analisar', 'Pré-visualizar', 'Confirmar'],
  },
}

export function renderProductStory(direction) {
  return `
    <div class="product-story story-${direction}">
      <section class="story-intro" id="story-systems">
        <div class="story-wrap story-intro-grid">
          <p class="story-label">DENTRO DO NODDY / SISTEMAS REAIS</p>
          <div class="story-intro-copy">
            <h2>Um só bot.<br><em>Todo o servidor ligado.</em></h2>
            <p class="story-lead">Em vez de instalar um bot para cada problema, o servidor ganha uma única interface para proteger, apoiar, envolver e administrar a comunidade.</p>
            <dl class="story-metrics" aria-label="Dimensão atual dos comandos do Noddy">
              <div><dt>10</dt><dd>comandos raiz</dd></div>
              <div><dt>74</dt><dd>ações reais</dd></div>
              <div><dt>01</dt><dd>interface comum</dd></div>
            </dl>
          </div>
          <nav class="story-command-index" aria-label="Famílias de comandos do Noddy">
            <span>/noddy</span><span>/perfil</span><span>/comunidade</span><span>/suporte</span><span>/moderar</span><span>/configurar</span><span>/audio</span><span>/utilidade</span><span>/assistente</span><span>/servidor</span>
          </nav>
        </div>
      </section>

      <section class="story-systems" aria-labelledby="story-systems-title">
        <div class="story-wrap">
          <header class="story-section-head">
            <p class="story-label">UM BOT / SEIS FRENTES</p>
            <h2 id="story-systems-title">O que acontece<br>depois de o adicionares.</h2>
          </header>
          <div class="story-system-list">
            <article class="story-system-row">
              <span>01</span><h3>Protege</h3>
              <div><p>AutoMod configurável, avisos, timeout, expulsão, banimento, histórico e memória de moderação.</p><small>/moderar · AutoMod · auditoria</small></div>
            </article>
            <article class="story-system-row">
              <span>02</span><h3>Apoia</h3>
              <div><p>Tickets privados, parcerias, resposta segura do Noddy e passagem limpa para a equipa humana.</p><small>/suporte · tickets com IA</small></div>
            </article>
            <article class="story-system-row">
              <span>03</span><h3>Envolve</h3>
              <div><p>XP, rankings, conquistas, enquetes, sugestões, eventos, sorteios e procura de equipa.</p><small>/perfil · /comunidade</small></div>
            </article>
            <article class="story-system-row">
              <span>04</span><h3>Acompanha</h3>
              <div><p>Alertas de Twitch, YouTube e Kick, patch notes, jogos gratuitos e lembretes.</p><small>alertas de criador · atualizações</small></div>
            </article>
            <article class="story-system-row">
              <span>05</span><h3>Administra</h3>
              <div><p>Análise do servidor, centro administrativo, auditoria, lockdown, planos, exportação e importação.</p><small>/servidor · apenas com permissões</small></div>
            </article>
            <article class="story-system-row">
              <span>06</span><h3>Fica contigo</h3>
              <div><p>Música, fila, voz, consentimento, retenção e eliminação dos próprios dados.</p><small>/audio · privacidade por pessoa</small></div>
            </article>
          </div>
        </div>
      </section>

      <section class="story-command" id="story-command" aria-labelledby="story-command-title">
        <div class="story-wrap">
          <header class="story-section-head story-section-head-wide">
            <div>
              <p class="story-label">NÃO É SÓ EXECUTAR</p>
              <h2 id="story-command-title">Cada comando abre uma interface.</h2>
            </div>
            <p>Vês o que o Noddy entendeu, o que pretende fazer e o que precisa da tua confirmação. A mesma mensagem atualiza-se à medida que interages.</p>
          </header>

          <div class="story-command-shell">
            <nav class="story-mode-nav" aria-label="Demonstrações do Noddy">
              <button type="button" data-story-mode="moderation" data-active aria-pressed="true"><span>01</span>Moderação</button>
              <button type="button" data-story-mode="support" aria-pressed="false"><span>02</span>Suporte</button>
              <button type="button" data-story-mode="server" aria-pressed="false"><span>03</span>Servidor</button>
            </nav>
            <div class="story-live-panel" aria-live="polite">
              <div class="story-live-top"><span data-story-eyebrow>/moderar + AutoMod</span><i>EM DIRETO</i></div>
              <h3 data-story-title>Proteção com contexto, não apenas castigo.</h3>
              <p data-story-copy>O Noddy deteta spam, linguagem bloqueada, convites, links e abuso de maiúsculas. Remove a mensagem, avisa a pessoa em privado e deixa um registo para a equipa.</p>
              <ol class="story-flow" data-story-steps>
                <li>Detetar</li><li>Explicar</li><li>Registar</li>
              </ol>
              <div class="story-status"><span aria-hidden="true"></span><b data-story-status>Mensagem removida · membro avisado · registo criado</b></div>
            </div>
          </div>
        </div>
      </section>

      <section class="story-safety" aria-labelledby="story-safety-title">
        <div class="story-wrap">
          <header class="story-section-head">
            <p class="story-label">CONTROLO CONTINUA TEU</p>
            <h2 id="story-safety-title">Inteligente não significa<br>ter acesso a tudo.</h2>
          </header>
          <div class="story-safety-list">
            <article><span>01</span><h3>Hierarquia respeitada</h3><p>O Noddy valida as permissões do membro e do próprio bot antes de qualquer ação administrativa.</p></article>
            <article><span>02</span><h3>Impacto confirmado</h3><p>Limpezas, planos e mudanças estruturais mostram o contexto antes de acontecerem.</p></article>
            <article><span>03</span><h3>IA com limites</h3><p>Num ticket, a IA responde e orienta; não apaga, cria, bane nem altera o servidor.</p></article>
            <article><span>04</span><h3>Privacidade explícita</h3><p>Voz e áudio dependem de consentimento, têm retenção configurável e opção de apagar dados.</p></article>
          </div>
        </div>
      </section>

      <section class="story-final">
        <div class="story-wrap story-final-grid">
          <div class="story-final-copy">
            <p class="story-label">UM LUGAR PARA COMEÇAR</p>
            <h2>Abre <strong>/noddy</strong>.<br>O resto aparece quando precisas.</h2>
            <p>Explora os sistemas, vê o plano e decide. Sem decorar dezenas de comandos nem saltar entre vinte bots diferentes.</p>
            <a href="#story-systems">Rever tudo <span aria-hidden="true">↑</span></a>
          </div>
          <figure class="story-final-figure" aria-label="Noddy a dar as boas-vindas">
            <span aria-hidden="true">10 → 74</span>
            <img src="/site novo/assets/mascots/noddy-wave-small.webp" width="360" height="286" alt="Noddy a acenar" loading="lazy">
          </figure>
        </div>
      </section>
    </div>`
}

export function initProductStory(root) {
  const buttons = [...root.querySelectorAll('[data-story-mode]')]
  if (!buttons.length) return () => {}

  const title = root.querySelector('[data-story-title]')
  const copy = root.querySelector('[data-story-copy]')
  const eyebrow = root.querySelector('[data-story-eyebrow]')
  const status = root.querySelector('[data-story-status]')
  const steps = root.querySelector('[data-story-steps]')
  const panel = root.querySelector('.story-live-panel')

  const onClick = event => {
    const button = event.currentTarget
    const preview = previews[button.dataset.storyMode]
    if (!preview) return

    buttons.forEach(item => {
      const active = item === button
      item.toggleAttribute('data-active', active)
      item.setAttribute('aria-pressed', String(active))
    })
    eyebrow.textContent = preview.eyebrow
    title.textContent = preview.title
    copy.textContent = preview.copy
    status.textContent = preview.status
    steps.innerHTML = preview.steps.map(step => `<li>${step}</li>`).join('')
    panel?.animate(
      [
        { opacity: 0.45, transform: 'translateY(8px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' },
    )
  }

  buttons.forEach(button => button.addEventListener('click', onClick))
  return () => buttons.forEach(button => button.removeEventListener('click', onClick))
}
