import fs from 'node:fs/promises'
import path from 'node:path'
import { renderCinematic } from '../art-direction-prototypes/variants/cinematic.js'
import { renderPlayground } from '../art-direction-prototypes/variants/playground.js'
import { renderAtelier } from '../art-direction-prototypes/variants/atelier.js'

const root = path.resolve('art-direction-prototypes')
const output = path.join(root, 'claude')
const styles = await fs.readFile(path.join(root, 'styles.css'), 'utf8')
const variants = [
  { slug: 'cinematic', label: 'Cinemático', render: renderCinematic },
  { slug: 'playground', label: 'Playground', render: renderPlayground },
  { slug: 'atelier', label: 'Atelier', render: renderAtelier },
]

const document = ({ label, slug, markup }) => `<!doctype html>
<html lang="pt-PT">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Noddy — direção ${label} — revisão estática</title>
    <meta name="description" content="Protótipo visual estático da direção ${label} para o website do bot Discord Noddy.">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,700&family=DM+Sans:opsz,wght@9..40,400;9..40,600&family=Fredoka:wght@500;600;700&family=Instrument+Serif:ital@0;1&family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>${styles}</style>
    <style>
      .static-review-note { position: fixed; top: 14px; left: 50%; translate: -50%; z-index: 2147483646; width: max-content; max-width: calc(100% - 24px); padding: 9px 14px; border-radius: 999px; background: rgba(8,13,28,.9); color: white; font: 600 11px/1.3 system-ui,sans-serif; box-shadow: 0 10px 32px rgba(0,0,0,.2); }
      .proto-picker { display: none !important; }
    </style>
  </head>
  <body data-static-review="${slug}">
    <aside class="static-review-note">Revisão estática · ${label} · HTML e CSS incluídos · sem JavaScript</aside>
    <main id="stage">${markup}</main>
  </body>
</html>`

const index = `<!doctype html>
<html lang="pt-PT">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Noddy — protótipos estáticos para revisão</title>
    <meta name="description" content="Três direções artísticas estáticas para revisão do website do bot Discord Noddy.">
    <style>
      :root { color-scheme: dark; font-family: system-ui, sans-serif; }
      * { box-sizing: border-box; }
      body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 32px; background: #071633; color: #f7faff; }
      main { width: min(760px, 100%); }
      p { color: #aebbd4; line-height: 1.65; }
      nav { display: grid; gap: 12px; margin-top: 30px; }
      a { display: flex; justify-content: space-between; gap: 20px; padding: 20px 22px; border: 1px solid #38517f; border-radius: 18px; color: inherit; text-decoration: none; }
      a:hover, a:focus-visible { border-color: #ffc72c; outline: none; }
      small { color: #aebbd4; }
    </style>
  </head>
  <body>
    <main>
      <p>NODDY / REVISÃO ARTÍSTICA</p>
      <h1>Três protótipos estáticos.</h1>
      <p>Estas páginas contêm o HTML já renderizado e todo o CSS inline. Não utilizam JavaScript nem iframes, para permitir inspeção por leitores que não executam a aplicação original.</p>
      <nav aria-label="Direções artísticas">
        ${variants.map(({ slug, label }) => `<a href="./${slug}.html"><strong>${label}</strong><small>Abrir HTML/CSS estático →</small></a>`).join('')}
      </nav>
    </main>
  </body>
</html>`

await fs.mkdir(output, { recursive: true })
await Promise.all([
  fs.writeFile(path.join(output, 'index.html'), index),
  ...variants.map(variant => fs.writeFile(
    path.join(output, `${variant.slug}.html`),
    document({ ...variant, markup: variant.render() }),
  )),
])

console.log(`Revisão estática criada em ${output}`)
