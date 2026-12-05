import { renderProductStory } from '../content.js'

export function renderCinematic() {
  return `
    <article class="concept concept-cinematic" data-concept="cinematic">
      <section class="concept-hero cine-hero">
      <div class="cine-sky" aria-hidden="true">
        <svg viewBox="0 0 1200 900" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="cineGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0" stop-color="#2f7bff" stop-opacity=".38" />
              <stop offset=".55" stop-color="#0d2b73" stop-opacity=".1" />
              <stop offset="1" stop-color="#020617" stop-opacity="0" />
            </radialGradient>
            <pattern id="cineStars" width="96" height="96" patternUnits="userSpaceOnUse">
              <circle cx="10" cy="14" r="1.2" fill="#fff" opacity=".62" />
              <circle cx="70" cy="48" r=".8" fill="#8bb8ff" opacity=".5" />
              <circle cx="38" cy="82" r="1" fill="#ffc72c" opacity=".42" />
            </pattern>
          </defs>
          <rect width="1200" height="900" fill="url(#cineStars)" />
          <circle cx="835" cy="440" r="430" fill="url(#cineGlow)" />
          <path class="cine-orbit cine-orbit-a" d="M285 612C516 171 1030 110 1120 498C1182 765 799 888 474 712" />
          <path class="cine-orbit cine-orbit-b" d="M421 167C768 33 1108 253 1001 584C913 854 526 812 293 557" />
        </svg>
      </div>

      <header class="cine-nav">
        <a href="#" class="cine-mark" aria-label="Noddy"><span>N</span><b>Noddy</b></a>
        <span class="cine-status"><i></i> ligado ao Discord</span>
        <a class="cine-nav-link" href="#transmissao">ver sistema <span aria-hidden="true">↘</span></a>
      </header>

      <div class="cine-copy">
        <p class="cine-kicker">O teu servidor tem uma nova presença.</p>
        <h1><span>Um bot.</span><em>Um universo</em><span>inteiro.</span></h1>
        <p class="cine-intro">O Noddy reúne moderação, tickets, comunidade e inteligência numa presença que acompanha o servidor sem tomar o controlo.</p>
      </div>

      <div class="cine-character" aria-hidden="true">
        <span class="cine-halo"></span>
        <img src="../site%20novo/assets/mascots/noddy-wave.png" alt="" />
      </div>

      <section class="cine-transmission" id="transmissao" aria-label="Demonstração do comando Noddy">
        <div class="cine-transmission-head"><span>/noddy</span><small>transmissão 01</small></div>
        <p data-cine-message>“Prepara a moderação desta noite.”</p>
        <div class="cine-response">
          <span class="cine-pulse" aria-hidden="true"></span>
          <div><small>Noddy analisou o pedido</small><strong>3 ações prontas para rever</strong></div>
        </div>
        <button type="button" data-cine-toggle>abrir transmissão</button>
      </section>

      <footer class="cine-footer"><span>MODERAÇÃO</span><span>TICKETS</span><span>DAILY</span><span>ALERTAS</span></footer>
      </section>
      ${renderProductStory('cinematic')}
    </article>`
}

export function initCinematic(root) {
  const scene = root.querySelector('.concept-cinematic')
  const character = root.querySelector('.cine-character')
  const halo = root.querySelector('.cine-halo')
  const toggle = root.querySelector('[data-cine-toggle]')
  if (!scene || !character || !halo || !toggle) return () => {}

  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  const onMove = event => {
    if (!finePointer || reduced) return
    const x = (event.clientX / innerWidth - 0.5) * 18
    const y = (event.clientY / innerHeight - 0.5) * 12
    character.style.transform = `translate3d(${x}px, ${y}px, 0)`
    halo.style.transform = `translate3d(${-x * 0.45}px, ${-y * 0.45}px, 0)`
  }
  const onLeave = () => {
    character.style.transform = ''
    halo.style.transform = ''
  }
  const onToggle = () => {
    const open = scene.toggleAttribute('data-signal')
    toggle.textContent = open ? 'fechar transmissão' : 'abrir transmissão'
    toggle.setAttribute('aria-expanded', String(open))
  }

  scene.addEventListener('pointermove', onMove)
  scene.addEventListener('pointerleave', onLeave)
  toggle.addEventListener('click', onToggle)
  return () => {
    scene.removeEventListener('pointermove', onMove)
    scene.removeEventListener('pointerleave', onLeave)
    toggle.removeEventListener('click', onToggle)
  }
}
