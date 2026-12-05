import { State } from '../app.js'
import { renderHeader, renderFooter, DISCORD_INVITE_URL } from '../components/layout.js'

const experiences = {
  moderate: { icon:'shield-check', label:'Moderar', title:'O Noddy protege. Tu defines os limites.', copy:'Palavras, spam, convites, links e maiúsculas configurados na dashboard, com avisos privados e registos para a equipa.', image:'/img/emotes/shield.png', command:'/moderar central', tone:'red' },
  support: { icon:'messages-square', label:'Ajudar', title:'Um ticket que começa com resposta.', copy:'O assistente resolve dúvidas simples sem qualquer permissão administrativa. Quando a equipa assume, o Noddy sai do caminho.', image:'/img/emotes/tablet.png', command:'/suporte abrir', tone:'violet' },
  community: { icon:'party-popper', label:'Envolver', title:'Mais razões para voltar amanhã.', copy:'Conquistas, XP, eventos, equipas e sorteios vivem no mesmo sistema e partilham o contexto da comunidade.', image:'/img/emotes/cheer.png', command:'/comunidade criar-evento', tone:'gold' },
  create: { icon:'wand-sparkles', label:'Construir', title:'Descreve o servidor. O Noddy monta-o.', copy:'O dono recebe um plano completo com cargos, categorias, canais e módulos. Só é aplicado depois da confirmação.', image:'/img/emotes/king.png', command:'/servidor construir', tone:'blue' },
}

window.switchLandingExperience = function (key, button) {
  const item = experiences[key]
  const stage = document.getElementById('lr-experience-stage')
  if (!item || !stage) return
  document.querySelectorAll('.lr-experience-tab').forEach((tab) => tab.classList.toggle('is-active', tab === button))
  stage.classList.add('is-changing')
  setTimeout(() => {
    stage.dataset.tone = item.tone
    stage.querySelector('[data-exp-image]').src = item.image
    stage.querySelector('[data-exp-label]').textContent = item.label
    stage.querySelector('[data-exp-title]').textContent = item.title
    stage.querySelector('[data-exp-copy]').textContent = item.copy
    stage.querySelector('[data-exp-command]').textContent = item.command
    stage.classList.remove('is-changing')
  }, 180)
}

export function renderLandingPage() {
  const dashHref = State.authenticated ? '#dashboard' : '/api/auth/login'
  return `
    ${renderHeader('landing')}
    <main class="lr-site">
      <section class="lr-hero">
        <div class="lr-doodles"></div><div class="lr-star s1">✦</div><div class="lr-star s2">✦</div>
        <div class="lr-hero-inner">
          <div class="lr-character nv-reveal"><span class="lr-character-ring"></span><img src="/img/emotes/wave-hq.png" alt="Noddy a acenar"><span class="lr-pop p1"><i data-lucide="shield-check"></i></span><span class="lr-pop p2"><i data-lucide="music-2"></i></span><span class="lr-pop p3"><i data-lucide="sparkles"></i></span></div>
          <div class="lr-hero-copy nv-reveal"><span class="lr-eyebrow">UM BOT PARA O SERVIDOR TODO</span><h1>Olá, eu sou o<br><em>Noddy.</em></h1><p>Modero, organizo, respondo, crio eventos e dou vida à comunidade. Em vez de vinte bots diferentes, tens-me a mim.</p><div class="lr-hero-actions"><a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="lr-button lr-button-pink"><i data-lucide="plus"></i>Adiciona-me!</a><a href="#lr-story" class="lr-button lr-button-green"><i data-lucide="sparkles"></i>Descobrir</a><a href="${dashHref}" class="lr-button lr-button-purple"><i data-lucide="layout-dashboard"></i>Painel</a></div></div>
        </div>
        <div class="lr-wave" aria-hidden="true"></div>
      </section>

      <section class="lr-proof"><div><strong id="stat-commands">—</strong><span>ações disponíveis</span></div><i></i><div><strong id="stat-modules">—</strong><span>módulos ligados</span></div><i></i><div><strong id="stat-active-members">—</strong><span>membros alcançados</span></div></section>

      <section id="lr-story" class="lr-intro">
        <div class="lr-intro-copy nv-reveal"><span class="lr-small-label">O PROBLEMA</span><h2>O teu servidor não precisa de uma pasta cheia de bots.</h2><p>Cada bot novo traz mais comandos, mais painéis e mais permissões. O Noddy liga tudo numa experiência só — com uma forma de usar que continua igual em qualquer módulo.</p><a href="#lr-system">Ver o sistema completo <i data-lucide="arrow-down-right"></i></a></div>
        <div class="lr-bot-chaos nv-reveal"><div class="lr-mini-bot b1"><i data-lucide="music"></i></div><div class="lr-mini-bot b2"><i data-lucide="ticket"></i></div><div class="lr-mini-bot b3"><i data-lucide="shield"></i></div><div class="lr-mini-bot b4"><i data-lucide="trophy"></i></div><div class="lr-mini-bot b5"><i data-lucide="bell"></i></div><span class="lr-chaos-arrow"><i data-lucide="arrow-right"></i></span><div class="lr-one-bot"><img src="/img/emotes/happy.png" alt="Noddy"><b>um bot</b></div></div>
      </section>

      <section id="lr-system" class="lr-system">
        <div class="lr-section-title nv-reveal"><span>O NODDY POR DENTRO</span><h2>Escolhe o que precisas.<br>O resto continua ligado.</h2></div>
        <div class="lr-experience-shell nv-reveal">
          <nav class="lr-experience-nav" aria-label="Experiências do Noddy">${Object.entries(experiences).map(([key,item],index)=>`<button class="lr-experience-tab ${index===0?'is-active':''}" onclick="window.switchLandingExperience('${key}',this)"><span>0${index+1}</span><i data-lucide="${item.icon}"></i><b>${item.label}</b></button>`).join('')}</nav>
          <article id="lr-experience-stage" class="lr-experience-stage" data-tone="red"><div class="lr-stage-copy"><span data-exp-label>${experiences.moderate.label}</span><h3 data-exp-title>${experiences.moderate.title}</h3><p data-exp-copy>${experiences.moderate.copy}</p><code data-exp-command>${experiences.moderate.command}</code></div><div class="lr-stage-visual"><div class="lr-ui-window"><span class="lr-window-top"><i></i><i></i><i></i></span><div class="lr-ui-line"><b>Proteção do servidor</b><em>ATIVA</em></div><div class="lr-ui-row"><span>Spam e repetição</span><i></i></div><div class="lr-ui-row"><span>Linguagem bloqueada</span><i></i></div><div class="lr-ui-row"><span>Registo privado</span><i></i></div></div><img data-exp-image src="${experiences.moderate.image}" alt="Noddy"></div></article>
        </div>
      </section>

      <section class="lr-feature lr-feature-moderation"><div class="lr-feature-art nv-reveal"><img src="/img/emotes/shield.png" alt="Noddy a proteger o servidor"><span class="lr-orbit o1">SPAM</span><span class="lr-orbit o2">LINKS</span><span class="lr-orbit o3">LOGS</span></div><div class="lr-feature-copy nv-reveal"><span>MODERAÇÃO QUE EXPLICA</span><h2>Proteção sem transformar o servidor numa prisão.</h2><p>Configuras cada regra no painel. Quando algo acontece, o membro recebe um aviso privado e a equipa vê exatamente porquê.</p><ul><li><i data-lucide="check"></i>Filtros independentes</li><li><i data-lucide="check"></i>Timeout opcional</li><li><i data-lucide="check"></i>Memória de incidentes</li></ul><a href="${dashHref}">Configurar moderação <i data-lucide="arrow-right"></i></a></div></section>

      <section class="lr-feature lr-feature-ticket"><div class="lr-feature-copy nv-reveal"><span>TICKETS COM RESPOSTA</span><h2>Uma dúvida rápida não precisa de horas de espera.</h2><p>O Noddy ajuda dentro do ticket, mas funciona numa zona segura: pode conversar e orientar, nunca executar ações administrativas.</p><div class="lr-safety-note"><i data-lucide="lock-keyhole"></i><p><strong>Sem atalhos perigosos.</strong><br>Pedidos para apagar, banir ou mudar permissões são recusados e encaminhados para a equipa.</p></div></div><div class="lr-ticket-demo nv-reveal"><div class="lr-ticket-msg user"><span>S</span><p>Como verifico a minha conta?</p></div><div class="lr-ticket-msg bot"><img src="/img/emotes/happy.png" alt=""><p><strong>Noddy</strong><br>Eu explico. Se precisar de acesso, chamo já a equipa.</p></div><div class="lr-ticket-status"><i></i>Noddy a ajudar · equipa disponível</div></div></section>

      <section class="lr-feature lr-feature-creators"><div class="lr-creator-board nv-reveal"><img src="/img/emotes/cool.png" alt="Noddy com criadores"><div class="lr-platform youtube">YouTube <i></i></div><div class="lr-platform twitch">Twitch <i></i></div><div class="lr-platform tiktok">TikTok <i></i></div><div class="lr-platform kick">Kick <i></i></div></div><div class="lr-feature-copy nv-reveal"><span>CREATOR RADAR</span><h2>Entrou em live? O servidor já sabe.</h2><p>Associa criadores e escolhe o canal. O Noddy acompanha publicações e diretos, sem exigir que alguém copie links manualmente.</p><a href="${dashHref}">Ligar criadores <i data-lucide="arrow-right"></i></a></div></section>

      <section class="lr-owner"><div class="lr-owner-inner"><div class="lr-owner-copy nv-reveal"><span>EXCLUSIVO DO DONO</span><h2>“Cria o meu servidor do zero.”</h2><p>Escreve o objetivo, tema e comunidade. O Noddy prepara cargos, categorias, canais, tickets, moderação, LFG, voz e onboarding. Mostra o plano primeiro; só constrói quando confirmares.</p><div class="lr-prompt"><i data-lucide="sparkles"></i><span>Quero uma comunidade de Valorant com torneios, equipas e área de criadores…</span><kbd>↵</kbd></div></div><img class="lr-owner-noddy nv-reveal" src="/img/emotes/king.png" alt="Noddy a construir o servidor"></div></section>

      <section class="lr-final"><img src="/img/emotes/rocket.png" alt="Noddy pronto para arrancar"><div><span>O TEU SERVIDOR, MAS COM VIDA</span><h2>Vamos fazer isto<br>juntos?</h2><p>Adiciona o Noddy e abre o painel. A primeira configuração fica guiada e privada para a tua equipa.</p><a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="lr-button lr-button-pink"><i data-lucide="plus"></i>Adicionar ao Discord</a></div></section>
    </main>${renderFooter()}`
}

export async function hydrateLandingStats() { try { const response=await fetch('/api/stats/public');const data=await response.json();if(!data.ok)return;const values={'stat-commands':data.stats.commandsAvailable,'stat-modules':data.stats.modulesOnline,'stat-active-members':Number(data.stats.activeMembers||0).toLocaleString('pt-PT')};Object.entries(values).forEach(([id,value])=>{const el=document.getElementById(id);if(el)el.textContent=value}) } catch {} }
