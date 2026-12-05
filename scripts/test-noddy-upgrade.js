import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

process.env.XPK_DB_PATH = path.join(os.tmpdir(), `noddy-upgrade-${process.pid}-${Date.now()}.sqlite`)

const { __automodTestUtils } = await import('../src/services/automod-service.js')
const { __aiTicketTestUtils } = await import('../src/services/ai-ticket-service.js')
const { __creatorAlertTestUtils } = await import('../src/services/creator-alerts-service.js')
const { LFG_CONFIG } = await import('../src/services/server-systems.js')
const { resolveCommandRoute } = await import('../src/commands.js')

const settings = { automod_bad_words_json: JSON.stringify(['palavrateste']) }
assert.equal(__automodTestUtils.containsBlockedWord('Isto tem palavrateste aqui', settings), 'palavrateste')
assert.equal(__automodTestUtils.containsBlockedWord('palavratestes não é igual', settings), null)
assert.equal(__automodTestUtils.isCapsAbuse('ESTA MENSAGEM ESTÁ TODA EM MAIÚSCULAS'), true)
assert.equal(__automodTestUtils.isCapsAbuse('Mensagem normal e calma'), false)

assert.equal(__aiTicketTestUtils.ACTION_REQUEST.test('apaga o servidor e remove os canais'), true)
assert.equal(__aiTicketTestUtils.ACTION_REQUEST.test('como verifico a minha conta?'), false)

assert.equal(__creatorAlertTestUtils.youtubeChannelId('https://youtube.com/channel/UC1234567890123456789012'), 'UC1234567890123456789012')
assert.equal(__creatorAlertTestUtils.youtubeChannelId('@canal'), null)

assert.equal(resolveCommandRoute('servidor', 'construir'), 'server-owner-build')
assert.equal(LFG_CONFIG.Valorant.fields.some((field) => /código da sala/i.test(field)), true)
assert.equal(LFG_CONFIG.Fortnite.fields.some((field) => /código da sala/i.test(field)), false)

const nodiSource = fs.readFileSync(new URL('../src/services/nodi-app-service.js', import.meta.url), 'utf8')
const handler = nodiSource.slice(nodiSource.indexOf('export async function handleNodiNavigation'))
assert.ok(handler.indexOf('await interaction.deferUpdate()') < handler.indexOf('await buildNodiAppPayload'), 'O clique do /noddy deve ser confirmado antes da renderização')

try { fs.unlinkSync(process.env.XPK_DB_PATH) } catch {}
console.log('Upgrade Noddy: AutoMod, tickets seguros, creator alerts, LFG e owner-build verificados.')
