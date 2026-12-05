import { renderProductStory } from '../content.js'

const systems = {
  nodi: ['NODI', 'Pergunta, planeia e executa através de uma interface que mostra primeiro o que vai acontecer.'],
  moderation: ['MODERAÇÃO', 'Filtros, avisos, registos e decisões configuradas por cada servidor.'],
  tickets: ['TICKETS', 'Apoio organizado com equipa humana e resposta do Noddy quando fizer sentido.'],
  week: ['WEEK', 'Um resumo claro da semana para não procurar acontecimentos em dezenas de canais.'],
}

export function renderAtelier() {
  return `
    <article class="concept concept-atelier" data-concept="atelier">
      <section class="concept-hero atelier-page-hero">
      <header class="atelier-nav">
        <a class="atelier-symbol" href="#" aria-label="Noddy">N/</a>
        <p>Uma presença para todo o servidor.</p>
        <a href="#atelier-product">Abrir produto</a>
      </header>

      <div class="atelier-rule atelier-rule-top" aria-hidden="true"></div>
      <div class="atelier-index" aria-hidden="true"><span>BOT</span><span>DISCORD</span><span>2026</span></div>

      <section class="atelier-hero">
        <div class="atelier-title" aria-label="Noddy">
          <span>N</span><span>O</span><span>D</span><span>D</span><span>Y</span>
        </div>
        <p class="atelier-statement">Menos bots.<br>Mais identidade.</p>
        <figure class="atelier-figure">
          <div class="atelier-blueprint" aria-hidden="true">
            <svg viewBox="0 0 600 720"><path d="M72 620 520 83M64 173h472M122 664h370M92 112v552M504 66v598"/><circle cx="302" cy="358" r="204"/><circle cx="302" cy="358" r="152"/></svg>
          </div>
          <img src="../site%20novo/assets/mascots/noddy-wave.png" alt="Noddy a acenar" />
          <figcaption>NODDY / UM BOT PARA O SERVIDOR INTEIRO</figcaption>
        </figure>
      </section>

      <section class="atelier-product" id="atelier-product" aria-live="polite">
        <div class="atelier-product-count"><span>01</span><small>/ 04</small></div>
        <div class="atelier-product-copy"><h1 data-atelier-title>NODI</h1><p data-atelier-copy>Pergunta, planeia e executa através de uma interface que mostra primeiro o que vai acontecer.</p></div>
        <div class="atelier-command"><small>NO DISCORD</small><strong>/noddy</strong><span>→ mostra o plano antes de executar</span></div>
      </section>

      <nav class="atelier-rail" aria-label="Sistemas do Noddy">
        <button type="button" data-system="nodi" data-active aria-pressed="true"><span>01</span>Nodi</button>
        <button type="button" data-system="moderation" aria-pressed="false"><span>02</span>Moderação</button>
        <button type="button" data-system="tickets" aria-pressed="false"><span>03</span>Tickets</button>
        <button type="button" data-system="week" aria-pressed="false"><span>04</span>Week</button>
      </nav>
      </section>
      ${renderProductStory('atelier')}
    </article>`
}

export function initAtelier(root) {
  const buttons = [...root.querySelectorAll('[data-system]')]
  const title = root.querySelector('[data-atelier-title]')
  const copy = root.querySelector('[data-atelier-copy]')
  const count = root.querySelector('.atelier-product-count span')
  const onClick = event => {
    const button = event.currentTarget
    const [nextTitle, nextCopy] = systems[button.dataset.system]
    buttons.forEach(item => {
      const active = item === button
      item.toggleAttribute('data-active', active)
      item.setAttribute('aria-pressed', String(active))
    })
    title.textContent = nextTitle
    copy.textContent = nextCopy
    count.textContent = String(buttons.indexOf(button) + 1).padStart(2, '0')
  }
  buttons.forEach(button => button.addEventListener('click', onClick))
  return () => buttons.forEach(button => button.removeEventListener('click', onClick))
}
