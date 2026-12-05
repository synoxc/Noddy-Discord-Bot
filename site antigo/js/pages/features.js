import { State } from '../app.js'
import { renderHeader, renderFooter } from '../components/layout.js'

const EXPERIENCES = {
  grow: { icon: 'trophy', label: 'Crescer', tone: 'sun', title: 'A participação passa a ter significado.', copy: 'XP por mensagens e voz, conquistas e rankings dão aos membros uma história dentro da comunidade.', commands: ['/perfil ver', '/perfil ranking', '/perfil conquistas'], image: '/img/emotes/king.png', points: ['XP com proteção contra spam', 'Cargos por nível', 'Conquistas automáticas'] },
  protect: { icon: 'shield-check', label: 'Proteger', tone: 'coral', title: 'Moderação com memória e contexto.', copy: 'A equipa consulta ocorrências anteriores, regista decisões e confirma ações importantes antes de avançar.', commands: ['/moderar historico', '/moderar registar', '/moderar limpar'], image: '/img/emotes/shield.png', points: ['Histórico por servidor', 'Permissões verificadas', 'Ações com confirmação'] },
  gather: { icon: 'party-popper', label: 'Juntar', tone: 'sky', title: 'Mais razões para a comunidade aparecer.', copy: 'Eventos, sorteios, equipas e jogos gratuitos vivem no mesmo espaço e seguem fluxos guiados.', commands: ['/comunidade sorteio', '/comunidade equipa', '/comunidade criar-evento'], image: '/img/emotes/cheer.png', points: ['Sorteios com duração definida', 'Eventos com vagas', 'Formação de equipas'] },
  assist: { icon: 'sparkles', label: 'Ajudar', tone: 'mint', title: 'IA e suporte no contexto certo.', copy: 'O assistente responde no servidor e os tickets encaminham pedidos para canais privados da equipa.', commands: ['/assistente', '/suporte abrir', '/configurar respostas-ia'], image: '/img/emotes/tablet.png', points: ['Groq e Gemini', 'Tickets privados', 'Respostas configuráveis'] },
  listen: { icon: 'headphones', label: 'Ouvir', tone: 'purple', title: 'Áudio com controlo e consentimento.', copy: 'Música e funções de voz com comandos claros, controlos simples e opções pessoais de privacidade.', commands: ['/audio tocar', '/audio consentimento-voz', '/audio apagar-os-meus-dados'], image: '/img/emotes/boba.png', points: ['Controlos de reprodução', 'Consentimento explícito', 'Eliminação de dados'] },
}

function experienceMarkup(key) {
  const item = EXPERIENCES[key] || EXPERIENCES.grow
  return `<div class="nv-experience-card nv-tone-${item.tone}">
    <div class="nv-experience-copy"><span class="nv-mini-label"><i data-lucide="${item.icon}"></i>${item.label}</span><h2>${item.title}</h2><p>${item.copy}</p>
    <ul>${item.points.map((point) => `<li><i data-lucide="check"></i>${point}</li>`).join('')}</ul>
    <div class="nv-code-row">${item.commands.map((command) => `<code>${command}</code>`).join('')}</div></div>
    <div class="nv-experience-art"><div class="nv-art-ring"></div><img src="${item.image}" alt="Nodi — ${item.label}"><span>${item.label}</span></div>
  </div>`
}

window.selectNodiExperience = function (key, button) {
  const panel = document.getElementById('experience-panel')
  if (!panel || !EXPERIENCES[key]) return
  document.querySelectorAll('.nv-experience-tab').forEach((tab) => tab.classList.toggle('is-active', tab === button))
  panel.classList.add('is-changing')
  setTimeout(() => { panel.innerHTML = experienceMarkup(key); panel.classList.remove('is-changing'); if (window.lucide) window.lucide.createIcons() }, 160)
}

export function renderFeaturesPage() {
  const dashHref = State.authenticated ? '#dashboard' : '/api/auth/login'
  return `
    ${renderHeader('features')}
    <main class="nv-site nv-inner-page">
      <section class="nv-subhero nv-subhero-universe">
        <div class="nv-subhero-copy nv-reveal"><span class="nv-section-index">O UNIVERSO DO NODI</span><h1>O teu servidor,<br><em>com mais vida.</em></h1><p>Não é uma coleção de ferramentas soltas. Cada parte do Nodi liga-se às outras para tornar a comunidade mais simples de gerir e mais interessante de viver.</p></div>
        <div class="nv-subhero-scene nv-reveal"><div class="nv-scene-blob"></div><img src="/img/emotes/happy.png" alt="Nodi feliz"><span class="nv-scene-chip chip-a"><i data-lucide="shield-check"></i>Moderação</span><span class="nv-scene-chip chip-b"><i data-lucide="music-2"></i>Áudio</span><span class="nv-scene-chip chip-c"><i data-lucide="party-popper"></i>Eventos</span></div>
      </section>
      <section class="nv-experience-section">
        <div class="nv-experience-intro nv-reveal"><span class="nv-section-index">ESCOLHE UMA NECESSIDADE</span><h2>O que queres fazer<br><em>pelo teu servidor?</em></h2></div>
        <div class="nv-experience-tabs nv-reveal" role="tablist">${Object.entries(EXPERIENCES).map(([key,item],index) => `<button class="nv-experience-tab ${index === 0 ? 'is-active' : ''}" onclick="window.selectNodiExperience('${key}', this)" type="button"><i data-lucide="${item.icon}"></i><span>${item.label}</span></button>`).join('')}</div>
        <div id="experience-panel" class="nv-experience-panel nv-reveal">${experienceMarkup('grow')}</div>
      </section>
      <section class="nv-connected-section">
        <div class="nv-connected-head nv-reveal"><div><span class="nv-section-index">TUDO LIGADO</span><h2>Uma ação pode melhorar<br><em>o servidor inteiro.</em></h2></div><p>O Nodi trabalha com o contexto do servidor. Os módulos partilham uma estrutura coerente, sem te obrigar a aprender uma interface diferente para cada tarefa.</p></div>
        <div class="nv-connected-grid">
          <article class="nv-connected-card nv-connected-wide nv-reveal"><div><span>PAINÉIS NO DISCORD</span><h3>O comando abre uma experiência, não uma mensagem perdida.</h3><p>Vês o que será alterado, completas os dados num modal e confirmas apenas quando estiver tudo certo.</p></div><img src="/img/panels/panel-dashboard-peek.jpg" alt="Pré-visualização de um painel do Nodi"></article>
          <article class="nv-connected-card nv-connected-dark nv-reveal"><img src="/img/emotes/laptop.png" alt="Nodi no computador"><div><span>DASHBOARD WEB</span><h3>Configuração visual para a equipa.</h3><p>Gere os módulos num espaço privado ligado ao Discord.</p></div></article>
          <article class="nv-connected-card nv-connected-yellow nv-reveal"><div><span>PRIMEIRA ENTRADA</span><h3>O guia aparece no momento certo.</h3><p>Na primeira instalação, o Nodi cria um canal privado para os administradores saberem por onde começar.</p></div><img src="/img/emotes/wave.png" alt="Nodi a dar as boas-vindas"></article>
        </div>
      </section>
      <section class="nv-page-cta"><div class="nv-page-cta-card nv-reveal"><img src="/img/emotes/jump.png" alt="Noddy entusiasmado"><div><span>EXPLORA À TUA MANEIRA</span><h2>Vê os dez hubs<br>ou abre o painel.</h2><p>Começa pelo Noddy OS para perceberes tudo o que já existe.</p></div><div><a href="#commands" class="nv-button nv-button-sun">Explorar comandos</a><a href="${dashHref}" class="nv-quiet-link">Abrir painel</a></div></div></section>
    </main>
    ${renderFooter()}
  `
}
