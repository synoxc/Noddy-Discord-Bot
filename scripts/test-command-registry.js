import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { commands, operationalCommandNames, resolveCommandRoute } from '../src/commands.js'

const names = commands.map((command) => command.name)
assert.equal(new Set(names).size, names.length, 'Os nomes dos slash commands devem ser únicos')
assert.deepEqual([...operationalCommandNames].sort(), [...names].sort(), 'O catálogo publicado deve refletir os comandos definidos')
assert.ok(names.includes('noddy'), 'O centro principal deve ser publicado como /noddy')
assert.ok(!names.includes('nodi'), 'A grafia antiga /nodi não deve continuar publicada')
assert.equal(resolveCommandRoute('noddy'), 'nodi-home', '/noddy deve abrir a aplicação interativa existente')

for (const command of commands) {
  const options = command.toJSON().options || []
  for (const subcommand of options.filter((item) => item.type === 1)) {
    assert.ok(resolveCommandRoute(command.name, subcommand.name), `${command.name} ${subcommand.name}: rota em falta`)
    let optionalOptionSeen = false
    for (const option of subcommand.options || []) {
      if (!option.required) optionalOptionSeen = true
      else assert.equal(optionalOptionSeen, false, `${command.name} ${subcommand.name}: opção obrigatória depois de opcional`)
    }
  }
}

const sourceDir = path.dirname(fileURLToPath(import.meta.url))
const interactionSource = fs.readFileSync(path.join(sourceDir, '..', 'src', 'index.js'), 'utf8')
assert.match(interactionSource, /resolveCommandRoute\(/, 'O dispatcher deve resolver a rota dos subcomandos')

console.log(`Catálogo válido: ${names.length} comandos principais com todas as rotas associadas.`)
