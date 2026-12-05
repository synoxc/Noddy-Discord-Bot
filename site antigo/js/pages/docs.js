import { renderHeader, renderFooter, DISCORD_INVITE_URL } from '../components/layout.js'

const HUBS = [
  { command: 'perfil', icon: 'badge-check', color: 'blue', title: 'O teu perfil no servidor', copy: 'Vê progresso, posição e conquistas sem andares à procura de menus.', actions: ['ver', 'ranking', 'conquistas', 'catalogo'] },
  { command: 'comunidade', icon: 'party-popper', color: 'sun', title: 'Momentos que juntam pessoas', copy: 'Cria eventos, sorteios e alertas de jogos grátis num só sítio.', actions: ['equipa', 'sorteio', 'sorteios', 'encerrar-sorteio', 'jogos-gratis', 'criar-evento', 'divulgar-criador'] },
  { command: 'suporte', icon: 'life-buoy', color: 'purple', title: 'Ajuda que chega à equipa', copy: 'Abre atendimentos, publica o painel e acompanha parcerias.', actions: ['abrir', 'publicar-painel', 'parcerias', 'rever-parcerias'] },
  { command: 'moderar', icon: 'shield-check', color: 'coral', title: 'Segurança com contexto', copy: 'Consulta o histórico antes de moderar e confirma operações sensíveis.', actions: ['limpar', 'registar', 'historico', 'apagar-historico'] },
  { command: 'configurar', icon: 'sliders-horizontal', color: 'mint', title: 'O servidor à tua maneira', copy: 'Organiza cargos, XP, respostas e automações sem comandos soltos.', actions: ['cargos', 'mapear-cargo', 'recompensa-xp', 'conquista', 'afk', 'atualizar-paineis', 'atualizacoes', 'respostas-ia', 'retencao-voz'] },
  { command: 'audio', icon: 'headphones', color: 'pink', title: 'Música, voz e privacidade', copy: 'Controla a música e gere consentimentos de voz com transparência.', actions: ['tocar', 'saltar', 'entrar', 'sair', 'consentimento-voz', 'consentimento-audio', 'apagar-os-meus-dados'] },
  { command: 'assistente', icon: 'sparkles', color: 'blue', title: 'Ajuda inteligente no chat', copy: 'Usa IA para orientar a comunidade com o contexto do teu servidor.', actions: ['mensagem'] },
  { command: 'servidor', icon: 'blocks', color: 'ink', title: 'Estrutura feita com cuidado', copy: 'Analisa, planeia e configura o servidor sem perder controlo.', actions: ['analisar', 'desenhar', 'desfazer', 'limpar-canais', 'limpar-cargos', 'exportar', 'importar', 'equipa-staff'] },
]

function renderHub(hub, index) {
  const actions = hub.actions.map((action) => `<code>/${hub.command} ${action}</code>`).join('')
  return `
    <article class="nv-guide-card nv-guide-card-${hub.color} nv-reveal" style="--delay:${index * 55}ms">
      <div class="nv-guide-icon"><i data-lucide="${hub.icon}"></i></div>
      <div class="nv-guide-card-top"><p>/${hub.command}</p></div>
      <h2>${hub.title}</h2>
      <p>${hub.copy}</p>
      <div class="nv-guide-actions">${actions}</div>
    </article>
  `
}

export function renderDocsPage() {
  return `
    ${renderHeader('commands')}
    <main class="nv-site flex-1">
      <section class="nv-guide-hero">
        <div class="nv-guide-hero-orbit nv-guide-orbit-one"></div>
        <div class="nv-guide-hero-orbit nv-guide-orbit-two"></div>
        <div class="nv-guide-hero-inner nv-reveal">
          <span class="nv-section-index">GUIA INTERATIVO / 8 HUBS</span>
          <h1>Uma casa para<br><em>cada tarefa.</em></h1>
          <p>O Nodi organiza os comandos por aquilo que queres fazer. Escolhe uma área, vê as ações disponíveis e trata do servidor sem adivinhar.</p>
          <div class="nv-guide-stat-row">
            <div><strong>8</strong><span>áreas claras</span></div>
            <div><strong>44</strong><span>ações disponíveis</span></div>
            <div><strong>1</strong><span>bot no servidor</span></div>
          </div>
        </div>
      </section>

      <section class="nv-guide-main">
        <div class="nv-guide-intro nv-reveal">
          <div><span class="nv-section-index">COMEÇA POR AQUI</span><h2>Escolhe o que<br><em>precisas agora.</em></h2></div>
          <p>Cada bloco reúne ações relacionadas. Os comandos administrativos pedem confirmação e verificam as permissões do utilizador antes de alterar o servidor.</p>
        </div>
        <div class="nv-guide-grid">${HUBS.map(renderHub).join('')}</div>
      </section>

      <section class="nv-guide-help">
        <div class="nv-guide-help-card nv-reveal">
          <div><span>PRIMEIRA VEZ COM O NODI?</span><h2>Começa por configurar<br>o teu servidor.</h2><p>Abre <code>/configurar</code> no Discord. O Nodi apresenta os passos e mostra o impacto de cada alteração antes de a aplicar.</p></div>
          <a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="nv-button nv-button-sun">Adicionar ao Discord</a>
        </div>
      </section>
    </main>
    ${renderFooter()}
  `
}

export function renderGuidePage() {
  const steps = [
    ['Primeiro', 'Adiciona o Nodi', 'Escolhe o servidor e concede apenas as permissões de que os módulos precisam.'],
    ['Depois', 'Abre o guia privado', 'Na primeira entrada, o Nodi prepara um guia visível apenas à administração.'],
    ['Por fim', 'Escolhe um hub', 'Começa por /configurar ou /comunidade. Cada área mostra o que vai acontecer antes de confirmar.'],
  ]
  return `
    ${renderHeader('docs')}
    <main class="nv-site flex-1">
      <section class="nv-guide-main nv-guide-main-first">
        <div class="nv-guide-intro nv-reveal"><div><span class="nv-section-index">CONFIGURAÇÃO EM 3 PASSOS</span><h1>O Nodi explica-se<br><em>antes de agir.</em></h1></div><p>Ficas sempre a saber que permissões, canais ou mensagens serão usados antes de uma alteração ser feita.</p></div>
        <div class="nv-guide-steps">${steps.map(([number, title, copy]) => `<article class="nv-guide-step nv-reveal"><span>${number}</span><h2>${title}</h2><p>${copy}</p></article>`).join('')}</div>
      </section>
      <section class="nv-guide-help"><div class="nv-guide-help-card nv-reveal"><div><span>PRONTO PARA COMEÇAR?</span><h2>O teu servidor,<br>com um só bot.</h2><p>Adiciona o Nodi e começa com o guia privado da tua equipa.</p></div><a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="nv-button nv-button-sun">Adicionar ao Discord</a></div></section>
    </main>
    ${renderFooter()}
  `
}
