import assert from 'node:assert/strict'
import { buildGiveawayHub, buildGiveawayListHub, buildGiveawayModal, buildGiveawayStatusHub } from '../src/services/command-hub-service.js'

const guild = {
  name: 'Guild de Teste',
  iconURL: () => null,
}
const channel = { id: '123456789' }

const hub = buildGiveawayHub({ guild, targetChannel: channel, activeCount: 3 })
assert.equal(hub.ephemeral, true, 'O hub deve ser privado para não poluir o canal')
assert.equal(hub.embeds.length, 1, 'O hub deve apresentar um cartão de contexto')
assert.equal(hub.components.length, 1, 'O hub deve ter uma linha de ações')
assert.equal(hub.components[0].components.length, 2, 'O hub deve permitir criar ou consultar sorteios')
assert.match(hub.embeds[0].data.fields[0].value, /123456789/, 'O hub deve mostrar o canal que será afetado')

const list = buildGiveawayListHub({ guild, items: [{ id: 'ga_1', prize: 'Nitro', ends_at: Date.now() + 60_000 }] })
assert.equal(list.components[0].components.at(-1).data.custom_id, 'hub_giveaway_home', 'A lista deve regressar ao centro na mesma mensagem')
assert.match(list.embeds[0].data.description, /Nitro/)

const result = buildGiveawayStatusHub({ guild, title: 'Publicado', description: 'Concluído', success: true })
assert.equal(result.components[0].components[0].data.custom_id, 'hub_giveaway_home', 'O resultado deve manter navegação de regresso')

const modal = buildGiveawayModal().toJSON()
assert.equal(modal.components.length, 4, 'O modal deve recolher prémio, duração, vencedores e regra')
assert.equal(modal.components[0].components[0].custom_id, 'prize')
assert.equal(modal.components[1].components[0].custom_id, 'duration')

console.log('Command Hub: contexto, ações e modal validados.')
