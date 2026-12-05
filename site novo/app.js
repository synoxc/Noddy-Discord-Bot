const app = document.querySelector('#app')
const invite = window.__NODDY_INVITE__ || 'https://discord.com/oauth2/authorize?client_id=1173015093693403136&permissions=8&scope=bot%20applications.commands'

const routes = {
  inicio: renderHome,
  comandos: renderCommands,
  daily: renderDaily,
  week: renderWeek,
  sonhos: renderPremium,
  seguranca: renderSafety,
  dashboard: renderDashboard,
}

const routeTitles = {
  inicio: 'Noddy — o teu servidor num único bot',
  comandos: 'Comandos — Noddy',
  daily: 'Daily — Noddy',
  week: 'Week — Noddy',
  sonhos: 'Premium — Noddy',
  seguranca: 'Segurança — Noddy',
  dashboard: 'Dashboard — Noddy',
}

const commandRows = [
  ['noddy', 'Centro do servidor', 'Estado, alertas e ações que precisam da tua atenção.', 'Essencial'],
  ['perfil', 'Perfil & progresso', 'XP, níveis, ranking, Daily e conquistas pessoais.', 'Comunidade'],
  ['comunidade', 'Momentos & pessoas', 'Equipas, eventos, sugestões, enquetes e sorteios.', 'Comunidade'],
  ['suporte', 'Suporte organizado', 'Tickets humanos ou assistidos pelo Noddy, com contexto.', 'Suporte'],
  ['moderar', 'Moderação diária', 'Avisos, timeouts, expulsões, banimentos e histórico.', 'Segurança'],
  ['configurar', 'Configuração do Noddy', 'Módulos, cargos, alertas, voz, XP e automações.', 'Gestão'],
  ['audio', 'Música & voz', 'Reprodução, fila, consentimento e privacidade de voz.', 'Comunidade'],
  ['utilidade', 'Ferramentas rápidas', 'Lembretes, timestamps, informação e escolhas.', 'Utilidade'],
  ['assistente', 'Ajuda com contexto', 'Perguntas e orientação dentro dos limites definidos.', 'IA'],
  ['servidor', 'Controlo do dono', 'Análise, construção, auditoria, cópias e emergência.', 'Dono'],
]

const labContent = {
  resumo: {
    label: 'Pré-visualização · Central',
    title: 'Escolhe o que queres tratar',
    copy: 'O centro adapta-se ao servidor ligado. Sem um servidor, mostramos apenas as áreas disponíveis.',
    stats: [['Moderação', 'Configurar'], ['Tickets', 'Abrir'], ['Alertas', 'Rever']],
    action: 'Abrir central',
  },
  moderacao: {
    label: 'Pré-visualização · Moderação',
    title: 'Tu defines a regra e o limite',
    copy: 'Escolhe o que o Noddy pode filtrar, quando deve avisar e o que fica sempre para revisão humana.',
    stats: [['Ação automática', 'Configurável'], ['Regra', 'Por servidor'], ['Revisão', 'Sempre disponível']],
    action: 'Configurar moderação',
  },
  suporte: {
    label: 'Pré-visualização · Suporte',
    title: 'O ticket começa com contexto',
    copy: 'O Noddy pode responder ao básico e passa a conversa à equipa quando é preciso uma pessoa.',
    stats: [['Resposta inicial', 'Opcional'], ['Escalação', 'Para a equipa'], ['Histórico', 'No mesmo ticket']],
    action: 'Configurar tickets',
  },
  comunidade: {
    label: 'Pré-visualização · Comunidade',
    title: 'Cada evento fica numa mensagem',
    copy: 'Inscrições, equipa, lembrete e código da sala podem viver na mesma interface atualizável.',
    stats: [['Jogo', 'Escolhido ao criar'], ['Vagas', 'Definidas pela equipa'], ['Lembrete', 'Configurável']],
    action: 'Criar evento',
  },
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' })[char])

function icon(name) {
  const paths = {
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    shield: '<path d="M12 3 5 6v5c0 4.6 2.9 7.8 7 10 4.1-2.2 7-5.4 7-10V6l-7-3Z"/><path d="m9 12 2 2 4-5"/>',
    ticket: '<path d="M5 5h14v4a3 3 0 0 0 0 6v4H5v-4a3 3 0 0 0 0-6V5Z"/><path d="M13 8v8"/>',
    users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
    command: '<path d="M9 6v12M15 6v12M5 10h14M5 14h14"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9ZM10 21h4"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    play: '<path d="m8 5 11 7-11 7V5Z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
    sparkle: '<path d="m12 3 1.6 4.4L18 9l-4.4 1.6L12 15l-1.6-4.4L6 9l4.4-1.6L12 3ZM5 16l.8 2.2L8 19l-2.2.8L5 22l-.8-2.2L2 19l2.2-.8L5 16Z"/>',
  }
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[name] || paths.sparkle}</svg>`
}

const primaryAction = (label = 'Adicionar o Noddy') => `<a class="button button-primary" data-invite href="#">${label}${icon('arrow')}</a>`

function renderHome() {
  app.innerHTML = `
    <section class="hero" id="inicio">
      <div class="hero-copy">
        <p class="availability"><span></span>Online e pronto para conhecer o teu servidor</p>
        <h1>O teu Discord.<br><span>Sem o caos dos 20 bots.</span></h1>
        <p class="hero-lead">O Noddy modera, responde, organiza e dá vida à comunidade numa experiência que parece feita para o teu servidor.</p>
        <div class="hero-actions">${primaryAction()}<a class="button button-secondary" href="#produto">Experimentar no site${icon('play')}</a></div>
        <p class="hero-note">Começa grátis · configura em poucos minutos · mantém o controlo</p>
      </div>

      <div class="hero-demo" aria-label="Pré-visualização da aplicação do Noddy no Discord">
        <div class="command-stage">
          <header class="command-stage-bar"><span><i></i>Pré-visualização no Discord</span><code>/noddy</code></header>
          <div class="command-stage-body">
            <div class="command-mascot" aria-hidden="true"><span></span><img src="/assets/mascots/noddy-wave-small.webp" width="360" height="300" alt="" /></div>
            <div class="command-console">
              <p>Noddy · centro do servidor</p>
              <h2>O que queres tratar?</h2>
              <div class="command-choices">
                <button type="button">${icon('shield')}<span><b>Moderação</b><small>Regras, avisos e histórico</small></span>${icon('arrow')}</button>
                <button type="button">${icon('ticket')}<span><b>Suporte</b><small>Tickets e respostas assistidas</small></span>${icon('arrow')}</button>
                <button type="button">${icon('users')}<span><b>Comunidade</b><small>Eventos, XP e alertas</small></span>${icon('arrow')}</button>
              </div>
              <small class="command-truth">Os dados aparecem apenas depois de ligares um servidor.</small>
            </div>
          </div>
        </div>
        <button class="demo-replay" type="button" aria-label="Repetir demonstração">${icon('play')}Repetir</button>
        <span class="demo-caption">Um comando. Um ponto de partida claro.</span>
      </div>
    </section>

    <section class="proof-strip" aria-label="Resumo do produto">
      <p><strong id="stat-commands">74</strong><span>ações no catálogo real</span></p>
      <p><strong id="stat-centres">10</strong><span>centros publicados</span></p>
      <p class="proof-source">${icon('check')}Lido diretamente do catálogo do bot</p>
      <p class="proof-statement">Menos ruído no servidor.<br>Mais contexto para decidir.</p>
    </section>

    <section class="editorial-problem scene-entrance">
      <div>
        <p class="micro-label">O problema não é faltar outro bot.</p>
        <h2>É cada tarefa falar uma língua diferente.</h2>
      </div>
      <div class="system-routes" aria-label="Vários sistemas reunidos pelo Noddy">
        <div class="route-sources"><span>${icon('shield')}AutoMod</span><span>${icon('ticket')}Tickets</span><span>${icon('users')}Comunidade</span><span>${icon('chart')}XP</span><span>${icon('bell')}Alertas</span><span>${icon('play')}Áudio</span></div>
        <div class="route-merge" aria-hidden="true"><i></i><i></i><i></i><b></b></div>
        <div class="route-destination"><img src="/assets/mascots/noddy-happy.webp" width="200" height="161" alt="" /><span><small>Uma linguagem</small><b>Noddy</b></span></div>
      </div>
    </section>

    <section class="command-lab" id="produto">
      <div class="lab-intro scene-entrance">
        <p class="micro-label">Experimenta o produto</p>
        <h2>Não executas um comando às cegas.</h2>
        <p>Escolhes o contexto, vês o impacto e confirmas. A mesma interface muda contigo sem encher o canal de mensagens.</p>
      </div>
      <div class="lab-workspace scene-entrance">
        <div class="lab-tabs" role="tablist" aria-label="Áreas do Noddy">
          <button id="lab-tab-resumo" role="tab" aria-selected="true" aria-controls="lab-panel" tabindex="0" data-lab="resumo">Resumo</button>
          <button id="lab-tab-moderacao" role="tab" aria-selected="false" aria-controls="lab-panel" tabindex="-1" data-lab="moderacao">Moderação</button>
          <button id="lab-tab-suporte" role="tab" aria-selected="false" aria-controls="lab-panel" tabindex="-1" data-lab="suporte">Suporte</button>
          <button id="lab-tab-comunidade" role="tab" aria-selected="false" aria-controls="lab-panel" tabindex="-1" data-lab="comunidade">Comunidade</button>
        </div>
        <div id="lab-panel" class="lab-panel" role="tabpanel" aria-labelledby="lab-tab-resumo" aria-live="polite">${labPanel(labContent.resumo)}</div>
      </div>
    </section>

    <section class="module-index scene-entrance">
      <header><h2>Um sistema.<br>As ferramentas que realmente usas.</h2><a href="#comandos">Ver todos os comandos${icon('arrow')}</a></header>
      <div class="module-rows">
        ${moduleRow('01', 'Moderação', 'Regras claras, avisos privados e registos que a equipa consegue entender.', 'shield')}
        ${moduleRow('02', 'Tickets com IA', 'O Noddy resolve dúvidas simples e entrega o resto com contexto.', 'ticket')}
        ${moduleRow('03', 'Comunidade', 'Daily, Week, XP, conquistas, eventos, equipas e sorteios.', 'users')}
        ${moduleRow('04', 'Criadores', 'Twitch, YouTube, TikTok e Kick sem anúncios duplicados.', 'bell')}
        ${moduleRow('05', 'Dono do servidor', 'Analisa, planeia, constrói e permite desfazer alterações.', 'lock')}
      </div>
    </section>

    <section class="owner-flow">
      <div class="owner-copy scene-entrance">
        <p class="micro-label">Inteligência com limites</p>
        <h2>O Noddy pode cuidar do servidor. Nunca tomar conta dele.</h2>
        <p>Uma frase normal não é autorização administrativa. Mudanças sérias passam sempre por um plano visível e pela confirmação do dono.</p>
        <a href="#seguranca">Ver as regras de segurança${icon('arrow')}</a>
      </div>
      <ol class="decision-line scene-entrance">
        <li><span>1</span><div><b>Tu pedes</b><p>“Organiza o servidor para uma comunidade de VALORANT.”</p></div></li>
        <li><span>2</span><div><b>O Noddy planeia</b><p>Mostra categorias, canais, cargos e permissões antes de agir.</p></div></li>
        <li><span>3</span><div><b>Tu confirmas</b><p>O dono aprova, altera ou cancela o plano.</p></div></li>
        <li><span>4</span><div><b>Fica registado</b><p>Cada alteração tem histórico e opção de recuperação.</p></div></li>
      </ol>
    </section>

    <section class="return-loop scene-entrance">
      <div class="return-journey" aria-label="Ciclo entre Daily, Week e conquistas">
        <div class="journey-track" aria-hidden="true"></div>
        <span class="journey-stop journey-daily"><b>Daily</b><small>Hoje</small></span>
        <span class="journey-stop journey-week"><b>Week</b><small>A semana</small></span>
        <span class="journey-stop journey-win"><b>Conquista</b><small>O momento</small></span>
        <img src="/assets/mascots/noddy-laptop.webp" width="177" height="164" alt="Noddy ao computador" />
      </div>
      <div class="return-copy">
        <p class="micro-label">Um ciclo, não números inventados</p>
        <h2>O servidor ganha um ritmo sem virar uma obrigação.</h2>
        <p class="return-explainer">O Daily regista o regresso, o Week resume o que aconteceu e as conquistas guardam os momentos reais da comunidade.</p>
        <div class="return-links"><a href="#daily">Abrir Daily${icon('arrow')}</a><a href="#week">Conhecer o Week${icon('arrow')}</a></div>
      </div>
    </section>

    ${pricingSection()}

    <section class="final-cta scene-entrance">
      <img src="/assets/mascots/noddy-wave-small.webp" width="360" height="300" loading="lazy" alt="Noddy a acenar" />
      <div><h2>Menos bots.<br>Mais servidor.</h2><p>Instala o Noddy e começa apenas com os módulos de que precisas.</p>${primaryAction('Adicionar gratuitamente')}</div>
    </section>
    ${footer()}`
  activateHome()
  hydrateStats()
}

function labPanel(item) {
  return `<div class="lab-panel-copy"><p class="micro-label">${item.label}</p><h3>${item.title}</h3><span>${item.copy}</span></div><div class="lab-stats">${item.stats.map(([label, value]) => `<p><span>${label}</span><b>${value}</b></p>`).join('')}</div><button type="button">${item.action}${icon('arrow')}</button>`
}

function moduleRow(number, title, copy, glyph) {
  return `<article><span>${number}</span><i>${icon(glyph)}</i><h3>${title}</h3><p>${copy}</p><a href="#dashboard" aria-label="Configurar ${title}">${icon('arrow')}</a></article>`
}

function pricingSection() {
  return `<section class="pricing scene-entrance" id="premium"><header><p class="micro-label">Premium sem truques</p><h2>O gratuito resolve.<br>O Premium adapta-se.</h2></header><div class="plan-table"><article><span>Grátis</span><strong>€0<small>/sempre</small></strong><p>Para começar a organizar uma comunidade.</p><ul><li>${icon('check')}Moderação essencial</li><li>${icon('check')}Tickets e comunidade</li><li>${icon('check')}Daily, XP e conquistas</li></ul>${primaryAction('Adicionar grátis')}</article><article class="premium-plan"><span>Premium</span><strong>Em breve</strong><p>Para equipas que querem personalizar, automatizar e crescer.</p><ul><li>${icon('check')}Identidade visual por servidor</li><li>${icon('check')}Mais automações e limites</li><li>${icon('check')}Relatórios e apoio prioritário</li></ul><a class="button button-dark" href="#sonhos">Ver o que está a chegar${icon('arrow')}</a></article></div></section>`
}

function renderCommands() {
  app.innerHTML = pageIntro('Comandos', '10 portas.<br>74 ações.<br>Um só sistema.', 'Os comandos principais funcionam como portas de entrada. Abres uma área, escolhes a ação e continuas na mesma interface.', 'commands') + `
    <section class="command-browser">
      <div class="command-tools">
        <label class="search-field">${icon('search')}<span class="sr-only">Pesquisar comandos</span><input id="command-search" type="search" name="command-search" autocomplete="off" placeholder="Pesquisar por nome ou função…" /></label>
        <div class="category-filters" role="group" aria-label="Filtrar comandos"><button class="active" aria-pressed="true" data-category="Todos">Todos</button><button aria-pressed="false" data-category="Comunidade">Comunidade</button><button aria-pressed="false" data-category="Segurança">Segurança</button><button aria-pressed="false" data-category="Gestão">Gestão</button></div>
      </div>
      <div class="command-list" id="command-list">${commandRows.map(commandLine).join('')}</div>
      <p class="empty-command" id="command-empty" hidden>Nenhum comando corresponde a esta pesquisa.</p>
    </section>${footer()}`
  bindCommandBrowser()
}

function commandLine([command, title, copy, category]) {
  return `<article data-command="${escapeHtml(`${command} ${title} ${copy}`.toLowerCase())}" data-category="${escapeHtml(category)}"><code>/${command}</code><div><h2>${title}</h2><p>${copy}</p></div><span>${category}</span><a href="#dashboard" aria-label="Configurar ${title}">${icon('arrow')}</a></article>`
}

function renderDaily() {
  app.innerHTML = pageIntro('Daily', 'Um minuto hoje.<br>Uma história que cresce.', 'O Daily dá ritmo ao servidor sem obrigar ninguém a estar sempre online.', 'daily') + `
    <section class="daily-product scene-entrance">
      <div class="daily-ticket daily-empty">
        <header><img src="/assets/mascots/noddy-laptop.webp" width="177" height="164" alt="Noddy ao computador" /><div><span>Pré-visualização</span><strong>A tua sequência começa aqui</strong></div></header>
        <div class="week-dots" aria-label="Exemplo dos dias da semana"><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
        <p>Liga um servidor para o Daily usar atividade e recompensas reais.</p>
        <a class="button button-primary" href="#dashboard">Escolher servidor${icon('arrow')}</a>
      </div>
      <div class="daily-story"><h2>Recompensa o regresso, não o vício.</h2><p>A equipa define o que vale a pena. O Noddy mostra o progresso sem spam, mensagens gigantes ou rankings impossíveis de alcançar.</p><dl><div><dt>Streaks</dt><dd>Visíveis e simples de recuperar.</dd></div><div><dt>XP</dt><dd>Ajustado à cultura do servidor.</dd></div><div><dt>Conquistas</dt><dd>Momentos reais, não tarefas vazias.</dd></div></dl></div>
    </section>${footer()}`
}

function renderWeek() {
  app.innerHTML = pageIntro('Week', 'A semana inteira.<br>Sem procurar em todos os canais.', 'Um resumo visual criado apenas com a atividade real do servidor que escolheres.', 'week') + `
    <section class="week-report week-empty-state scene-entrance">
      <div class="week-empty-copy"><span class="week-status">Sem servidor ligado</span><h2>Primeiro escolhe a comunidade.</h2><p>O Noddy só cria o Week depois de receber dados reais. Aqui não usamos números de exemplo para fingir atividade.</p><a class="button button-primary" href="#dashboard">Escolher servidor${icon('arrow')}</a></div>
      <div class="week-ledger" aria-label="Campos que o Week vai preencher">
        <header><span>O teu Week</span><b>À espera de dados</b></header>
        <p><span>Membros ativos</span><strong>—</strong></p>
        <p><span>Tempo em voz</span><strong>—</strong></p>
        <p><span>Conquistas</span><strong>—</strong></p>
        <footer>O momento da semana aparece aqui quando existir atividade suficiente.</footer>
      </div>
    </section>${footer()}`
}

function renderPremium() {
  app.innerHTML = pageIntro('Premium', 'Paga por controlo.<br>Não por funcionalidades básicas.', 'O Noddy gratuito cuida do essencial. O Premium existe para comunidades que querem uma experiência própria.', 'premium') + pricingSection() + `
    <section class="premium-preview scene-entrance"><div><p class="micro-label">Estúdio do servidor</p><h2>O teu Noddy pode parecer mesmo teu.</h2><p>Escolhe a voz, o ritmo, os módulos, as recompensas e a identidade das interfaces sem perder a linguagem principal do produto.</p></div><div class="theme-studio"><div class="studio-stage"><span>Pré-visualização</span><img src="/assets/mascots/noddy-wave-small.webp" width="360" height="300" alt="Noddy a acenar" /><b>O teu servidor</b></div><div class="studio-controls"><label>Cor principal<input type="color" value="#155dfc" aria-label="Cor principal da pré-visualização" /></label><p><span>Tom da interface</span><b>Claro</b></p><p><span>Módulos visíveis</span><b>Escolher</b></p></div></div></section>${footer()}`
}

function renderSafety() {
  app.innerHTML = pageIntro('Segurança', 'A IA sugere.<br>A hierarquia decide.', 'O Noddy respeita o dono, os cargos e as permissões reais do Discord antes de qualquer ação.', 'safety') + `
    <section class="safety-console scene-entrance">
      <div class="safety-controls"><h2>O que o Noddy pode moderar?</h2><label><span><b>Spam repetido</b><small>Apagar e avisar em privado</small></span><input type="checkbox" checked /></label><label><span><b>Ligações suspeitas</b><small>Bloquear até revisão</small></span><input type="checkbox" checked /></label><label><span><b>Linguagem definida</b><small>Usar a lista deste servidor</small></span><input type="checkbox" /></label><label><span><b>Decisões da IA</b><small>Nunca banir automaticamente</small></span><input type="checkbox" disabled /></label></div>
      <div class="audit-preview"><span class="micro-label">Exemplo de registo</span><article>${icon('shield')}<div><b>Mensagem removida</b><p>Spam repetido · canal identificado no registo</p></div><button type="button">Rever</button></article><article>${icon('check')}<div><b>Nenhuma ação necessária</b><p>A ligação foi verificada e mantida.</p></div><button type="button">Detalhes</button></article><p class="security-note">O Noddy nunca ultrapassa a pessoa mais alta na hierarquia.</p></div>
    </section>
    <section class="owner-rules"><h2>Para mudanças estruturais</h2><ol><li><span>Pedido</span><p>O dono descreve o resultado.</p></li><li><span>Plano</span><p>O Noddy mostra cada alteração.</p></li><li><span>Confirmação</span><p>Só o dono pode avançar.</p></li><li><span>Histórico</span><p>O resultado pode ser auditado.</p></li></ol></section>${footer()}`
}

async function renderDashboard() {
  app.innerHTML = `<section class="dashboard-page"><div class="dashboard-copy"><a class="brand dashboard-brand" href="#inicio"><span class="brand-mark"><img src="/assets/mascots/noddy-happy.webp" width="200" height="161" alt="" /></span><span class="brand-word">Noddy</span></a><h1>O teu servidor,<br>sem menus impossíveis.</h1><p>Escolhe a comunidade e configura cada módulo com contexto.</p><a href="#inicio">Voltar ao site${icon('arrow')}</a></div><div id="dashboard-state" class="dashboard-state" aria-live="polite"><span class="loader" aria-hidden="true"></span><p>A abrir a tua central…</p></div></section>`
  const state = document.querySelector('#dashboard-state')
  try {
    const me = await fetch('/api/auth/me').then((response) => response.json())
    if (!me.authenticated) {
      state.innerHTML = `<img src="/assets/mascots/noddy-laptop.webp" width="177" height="164" alt="Noddy ao computador" /><p>Entra com Discord</p><h2>Escolhe o servidor que queres cuidar.</h2><span>Mostramos apenas comunidades onde tens autorização de gestão.</span><a class="button button-primary" href="/api/auth/login">Entrar com Discord${icon('arrow')}</a>`
      return
    }
    const response = await fetch('/api/guilds').then((value) => value.json())
    const guilds = response.guilds || []
    state.innerHTML = `<p>Olá, ${escapeHtml(me.user.global_name || me.user.username)}</p><h2>Qual é o servidor?</h2>${guilds.length ? `<div class="guild-list">${guilds.map((guild) => `<a href="#inicio"><span>${escapeHtml(guild.name).slice(0, 2).toUpperCase()}</span><b>${escapeHtml(guild.name)}</b><small>${guild.owner ? 'Dono' : 'Administrador'}</small>${icon('arrow')}</a>`).join('')}</div>` : '<span>Ainda não existe um servidor disponível nesta conta.</span>'}`
  } catch {
    state.innerHTML = '<h2>Não foi possível abrir o dashboard.</h2><p>Atualiza a página dentro de alguns segundos. O bot continua online.</p>'
  }
}

function pageIntro(label, title, lead, variant = 'default') {
  return `<section class="page-intro intro-${variant}"><p class="micro-label">${label}</p><h1>${title}</h1><span>${lead}</span><div class="intro-wire" aria-hidden="true"><i></i><i></i><i></i></div></section>`
}

function footer() {
  return `<footer class="site-footer"><div><a class="brand" href="#inicio"><span class="brand-mark"><img src="/assets/mascots/noddy-happy.webp" width="200" height="161" alt="" /></span><span class="brand-word">Noddy</span></a><p>Um bot. O teu servidor inteiro.</p></div><nav aria-label="Rodapé"><a href="#comandos">Comandos</a><a href="#seguranca">Segurança</a><a href="#sonhos">Premium</a><a href="#dashboard">Dashboard</a></nav><small>Feito para comunidades que querem menos ruído.</small></footer>`
}

function activateHome() {
  const demo = document.querySelector('.hero-demo')
  const play = () => {
    demo.classList.remove('demo-playing')
    requestAnimationFrame(() => requestAnimationFrame(() => demo.classList.add('demo-playing')))
  }
  setTimeout(play, 320)
  document.querySelector('.demo-replay')?.addEventListener('click', play)
  const tabs = [...document.querySelectorAll('[data-lab]')]
  const selectTab = (button) => {
    tabs.forEach((item) => {
      const selected = item === button
      item.setAttribute('aria-selected', String(selected))
      item.tabIndex = selected ? 0 : -1
    })
    const panel = document.querySelector('#lab-panel')
    panel.setAttribute('aria-labelledby', button.id)
    panel.classList.add('lab-changing')
    setTimeout(() => {
      panel.innerHTML = labPanel(labContent[button.dataset.lab])
      panel.classList.remove('lab-changing')
    }, 150)
  }
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => selectTab(button))
    button.addEventListener('keydown', (event) => {
      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
      if (!keys.includes(event.key)) return
      event.preventDefault()
      const nextIndex = event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? tabs.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
      tabs[nextIndex].focus()
      selectTab(tabs[nextIndex])
    })
  })
}

function bindCommandBrowser() {
  const input = document.querySelector('#command-search')
  const filters = [...document.querySelectorAll('[data-category]')]
  let category = 'Todos'
  const update = () => {
    const query = input.value.trim().toLowerCase()
    let visible = 0
    document.querySelectorAll('.command-list article').forEach((row) => {
      const matchesText = !query || row.dataset.command.includes(query)
      const matchesCategory = category === 'Todos' || row.dataset.category === category
      row.hidden = !(matchesText && matchesCategory)
      if (!row.hidden) visible += 1
    })
    document.querySelector('#command-empty').hidden = visible > 0
  }
  input.addEventListener('input', update)
  filters.forEach((button) => button.addEventListener('click', () => {
    category = button.dataset.category
    filters.forEach((item) => {
      const selected = item === button
      item.classList.toggle('active', selected)
      item.setAttribute('aria-pressed', String(selected))
    })
    update()
  }))
}

function attachSceneMotion() {
  const scenes = [...document.querySelectorAll('.scene-entrance')]
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    scenes.forEach((scene) => scene.classList.add('scene-visible'))
    return
  }
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return
    entry.target.classList.add('scene-visible')
    observer.unobserve(entry.target)
  }), { threshold: 0.14 })
  scenes.forEach((scene) => observer.observe(scene))
  setTimeout(() => scenes.forEach((scene) => scene.classList.add('scene-visible')), 2600)
}

async function hydrateStats() {
  try {
    const data = await fetch('/api/stats/public').then((response) => response.json())
    if (!data.ok) return
    document.querySelector('#stat-commands').textContent = data.stats.actionsAvailable || '74'
    document.querySelector('#stat-centres').textContent = data.stats.commandsAvailable || '10'
  } catch {}
}

function render() {
  const route = (location.hash || '#inicio').slice(1).split('/')[0] || 'inicio'
  ;(routes[route] || renderHome)()
  document.title = routeTitles[route] || routeTitles.inicio
  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    if (link.hash === `#${route}`) link.setAttribute('aria-current', 'page')
    else link.removeAttribute('aria-current')
  })
  document.querySelectorAll('[data-invite]').forEach((link) => { link.href = invite })
  attachSceneMotion()
  app.focus({ preventScroll: true })
  scrollTo({ top: 0, behavior: 'instant' })
}

const menuButton = document.querySelector('.menu-toggle')
const menu = document.querySelector('#mobile-menu')
const closeMenu = ({ restoreFocus = false } = {}) => {
  menu.hidden = true
  menuButton.setAttribute('aria-expanded', 'false')
  menuButton.setAttribute('aria-label', 'Abrir menu')
  document.body.classList.remove('menu-open')
  if (restoreFocus) menuButton.focus()
}
menuButton.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') === 'true'
  if (open) {
    closeMenu()
    return
  }
  menuButton.setAttribute('aria-expanded', 'true')
  menuButton.setAttribute('aria-label', 'Fechar menu')
  menu.hidden = false
  document.body.classList.add('menu-open')
  menu.querySelector('a')?.focus()
})
menu.addEventListener('click', () => closeMenu())
addEventListener('keydown', (event) => {
  if (menu.hidden) return
  if (event.key === 'Escape') {
    closeMenu({ restoreFocus: true })
    return
  }
  if (event.key !== 'Tab') return
  const links = [...menu.querySelectorAll('a[href]')]
  const first = links[0]
  const last = links.at(-1)
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault()
    last.focus()
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault()
    first.focus()
  }
})

addEventListener('scroll', () => {
  const max = document.documentElement.scrollHeight - innerHeight
  const ratio = max > 0 ? Math.min(1, scrollY / max) : 0
  document.documentElement.style.setProperty('--page-progress', ratio)
}, { passive: true })
addEventListener('hashchange', render)
render()
