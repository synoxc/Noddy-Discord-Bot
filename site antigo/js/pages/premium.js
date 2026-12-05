import { renderHeader, renderFooter, DISCORD_INVITE_URL } from '../components/layout.js'

const included = [
  ['command', '10 hubs e 63 ações'], ['layout-dashboard', 'Noddy OS e Dashboard'], ['shield-check', 'Moderação e histórico'],
  ['party-popper', 'Eventos e sorteios'], ['sparkles', 'Assistente com IA'], ['headphones', 'Áudio e privacidade'],
]

const plans = [
  { name: 'Free', icon: 'heart', copy: 'A base completa para uma comunidade real.', items: ['Interfaces visuais', 'Moderação, XP e tickets', 'Comunidade e música'] },
  { name: 'Pro', icon: 'sparkles', copy: 'Para comunidades que querem crescer com automação.', items: ['IA com memória e mais utilização', 'Automações e conteúdo agendado', 'Visuais e análises avançadas'] },
  { name: 'Business', icon: 'crown', copy: 'Operação avançada para várias comunidades.', items: ['Gestão multi-servidor', 'Histórico e backups alargados', 'Prioridade de processamento'] },
]

export function renderPremiumPage() {
  return `
    ${renderHeader('premium')}
    <main class="nv-site nv-inner-page">
      <section class="nv-premium-hero">
        <div class="nv-premium-copy nv-reveal"><span class="nv-section-index">NODDY PREMIUM · EM PREPARAÇÃO</span><h1>Mais do que extras.<br><em>Uma vantagem real.</em></h1><p>O Premium está a ser construído para poupar trabalho, dar mais controlo e transformar a experiência da comunidade. A base gratuita continua completa; os planos pagos acrescentam potência.</p><a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="nv-button nv-button-sun">Começar gratuitamente</a></div>
        <div class="nv-premium-art nv-reveal"><div class="nv-crown-glow"></div><img src="/img/emotes/king.png" alt="Noddy com uma coroa"><span>CONSTRUÍDO PARA CRESCER</span></div>
      </section>

      <section class="nv-free-section">
        <div class="nv-free-head nv-reveal"><span class="nv-section-index">TRÊS FORMAS DE USAR</span><h2>Começa simples.<br><em>Evolui sem trocar de bot.</em></h2><p>Os limites e preços serão publicados apenas quando cada vantagem estiver testada e pronta.</p></div>
        <div class="nv-roadmap-principles">${plans.map((plan, index) => `<div class="nv-reveal"><i data-lucide="${plan.icon}"></i><strong>Noddy ${plan.name}${index === 1 ? ' · MAIS POPULAR' : ''}</strong><p>${plan.copy}</p>${plan.items.map(item => `<small style="display:block;margin-top:.55rem">✓ ${item}</small>`).join('')}</div>`).join('')}</div>
      </section>

      <section class="nv-free-section">
        <div class="nv-free-head nv-reveal"><span class="nv-section-index">JÁ INCLUÍDO</span><h2>O essencial não fica<br><em>atrás de uma parede.</em></h2><p>Atualmente, podes usar os sistemas já implementados sem escolher um plano pago.</p></div>
        <div class="nv-free-grid">${included.map(([icon,label]) => `<article class="nv-free-item nv-reveal"><span><i data-lucide="${icon}"></i></span><strong>${label}</strong><i data-lucide="check"></i></article>`).join('')}</div>
      </section>

      <section class="nv-premium-roadmap">
        <div class="nv-roadmap-card nv-reveal">
          <div class="nv-roadmap-copy"><span class="nv-section-index">A REGRA DO PRODUTO</span><h2>Premium acrescenta potência.<br>Não estraga a base.</h2><p>As ferramentas essenciais continuam úteis gratuitamente. O valor pago vem de maior escala, automação, personalização, memória, análises e capacidade operacional.</p></div>
          <div class="nv-roadmap-principles"><div><i data-lucide="eye"></i><strong>Transparente</strong><p>Preço e benefícios explicados antes do lançamento.</p></div><div><i data-lucide="heart-handshake"></i><strong>Justo</strong><p>O bot gratuito continua útil para comunidades reais.</p></div><div><i data-lucide="flask-conical"></i><strong>Testado</strong><p>Nada é vendido antes de estar funcional.</p></div></div>
        </div>
      </section>

      <section class="nv-page-cta"><div class="nv-page-cta-card nv-reveal"><img src="/img/emotes/heart.png" alt="Nodi com um coração"><div><span>SEM CARTÃO, SEM COMPROMISSO</span><h2>Experimenta o Nodi<br>no teu servidor.</h2><p>Começa com o guia privado e escolhe os módulos de que precisas.</p></div><div><a href="${DISCORD_INVITE_URL}" target="_blank" rel="noopener" class="nv-button nv-button-sun">Adicionar gratuitamente</a><a href="#features" class="nv-quiet-link">Ver funcionalidades</a></div></div></section>
    </main>
    ${renderFooter()}
  `
}
