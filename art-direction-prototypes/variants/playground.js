import { renderProductStory } from '../content.js'

const tools = {
  moderation: ['Moderação', 'Apaga spam, aplica os filtros escolhidos e deixa a decisão final visível.'],
  tickets: ['Tickets', 'Abre apoio humano ou conversa com o Noddy para dúvidas simples.'],
  alerts: ['Alertas', 'Avisa quando um criador entra em direto ou publica conteúdo.'],
  daily: ['Daily', 'Cria uma rotina leve com XP, sequências e conquistas do servidor.'],
}

export function renderPlayground() {
  return `
    <article class="concept concept-playground" data-concept="playground">
      <section class="concept-hero play-hero">
      <svg class="playground-landscape" viewBox="0 0 1440 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <path class="play-sun" d="M1168 68a92 92 0 1 1-1 0" />
        <path class="play-hill play-hill-back" d="M-40 754C180 593 377 653 532 733c167 86 310 56 471-43 175-108 340-68 477 25v305H-40Z" />
        <path class="play-hill play-hill-front" d="M-40 834c246-123 456-87 649 18 165 90 360 62 537-34 134-73 250-69 334-27v229H-40Z" />
        <path class="play-route" d="M128 764C252 618 354 693 481 593c105-83 192-197 329-176 125 19 184 127 330 91" />
        <g class="play-stars"><path d="m146 147 13 32 34 7-27 22 4 35-29-18-31 15 9-34-24-25 35-2Z"/><path d="m1245 324 8 20 22 4-17 14 2 22-18-11-19 9 6-21-15-15 21-1Z"/><path d="m766 103 7 18 20 3-15 13 3 19-17-10-17 9 5-19-14-13 20-2Z"/></g>
      </svg>

      <header class="play-nav">
        <a href="#" class="play-logo"><span aria-hidden="true">N</span>Noddy</a>
        <p>Escolhe uma coisa para explorar.</p>
        <a href="#play-demo">Ver como funciona</a>
      </header>

      <section class="play-intro">
        <p>Não precisas de vinte bots.</p>
        <h1>O teu servidor<br><span>cabe aqui.</span></h1>
      </section>

      <div class="play-character" aria-hidden="true">
        <span class="play-shadow"></span>
        <img src="../site%20novo/assets/mascots/noddy-wave.png" alt="" />
        <span class="play-speech">Olá! O que vamos<br>tratar hoje?</span>
      </div>

      <nav class="play-tools" aria-label="Sistemas do Noddy">
        <button type="button" class="play-tool tool-shield" data-tool="moderation" data-active aria-pressed="true">
          <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 5 54 13v17c0 15-9 24-22 30C19 54 10 45 10 30V13Z"/><path d="m22 32 7 7 14-16"/></svg><span>Moderação</span>
        </button>
        <button type="button" class="play-tool tool-ticket" data-tool="tickets" aria-pressed="false">
          <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M9 16h46v12a7 7 0 0 0 0 14v7H9v-7a7 7 0 0 0 0-14Z"/><path d="M32 17v31"/></svg><span>Tickets</span>
        </button>
        <button type="button" class="play-tool tool-bell" data-tool="alerts" aria-pressed="false">
          <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M15 44h34l-5-7V26c0-8-5-14-12-14s-12 6-12 14v11Z"/><path d="M26 49c1 5 11 5 12 0"/></svg><span>Alertas</span>
        </button>
        <button type="button" class="play-tool tool-daily" data-tool="daily" aria-pressed="false">
          <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M13 14h38v38H13Z"/><path d="M13 25h38M23 8v12M41 8v12M22 34h8M36 34h8M22 43h8"/></svg><span>Daily</span>
        </button>
      </nav>

      <section class="play-demo" id="play-demo" aria-live="polite">
        <span class="play-demo-number">01</span>
        <div><h2 data-play-title>Moderação</h2><p data-play-copy>Apaga spam, aplica os filtros escolhidos e deixa a decisão final visível.</p></div>
        <span class="play-demo-arrow" aria-hidden="true">↗</span>
      </section>

      <div class="play-doodle play-doodle-one" aria-hidden="true">mais comunidade<br><span>menos confusão</span></div>
      <div class="play-doodle play-doodle-two" aria-hidden="true">toca nos objetos ↑</div>
      </section>
      ${renderProductStory('playground')}
    </article>`
}

export function initPlayground(root) {
  const buttons = [...root.querySelectorAll('[data-tool]')]
  const title = root.querySelector('[data-play-title]')
  const copy = root.querySelector('[data-play-copy]')
  const number = root.querySelector('.play-demo-number')
  const onClick = event => {
    const button = event.currentTarget
    const [nextTitle, nextCopy] = tools[button.dataset.tool]
    buttons.forEach(item => {
      const active = item === button
      item.toggleAttribute('data-active', active)
      item.setAttribute('aria-pressed', String(active))
    })
    title.textContent = nextTitle
    copy.textContent = nextCopy
    number.textContent = String(buttons.indexOf(button) + 1).padStart(2, '0')
  }
  buttons.forEach(button => button.addEventListener('click', onClick))
  return () => buttons.forEach(button => button.removeEventListener('click', onClick))
}
