import assert from 'node:assert/strict'
import { ChannelType } from 'discord.js'
import { createSignedSession, verifySignedSession, verifyCsrfToken } from '../src/web/services/discord-oauth.js'
import { __aiContextTestUtils, getAiConversation, rememberAiExchange } from '../src/services/ai-context-service.js'
import { activateServerLockdown, deactivateServerLockdown } from '../src/services/server-control-service.js'
import { Database } from '../src/core/database.js'

const secret = 'nvapi-super-secret-value-that-must-never-remain'
const session = createSignedSession({ user:{ id:'audit-user' }, accessToken:secret })
assert.equal(session.includes(secret), false, 'A sessão não expõe o token OAuth')
assert.equal(verifySignedSession(session).accessToken, secret, 'A sessão cifrada pode ser validada')
assert.doesNotThrow(() => verifySignedSession('a.b'))
assert.equal(verifySignedSession('a.b'), null, 'Sessão malformada é rejeitada sem exceção')
assert.doesNotThrow(() => verifyCsrfToken('u', 'x:y'))
assert.equal(verifyCsrfToken('u', 'x:y'), false)

const context = { guild:{ id:'g-audit' }, channel:{ id:'c-audit' }, author:{ id:'u-audit' } }
rememberAiExchange(context, `usa ${secret}`, 'Não vou guardar segredos.')
const history = getAiConversation(context)
assert.equal(history.length, 2)
assert.equal(history[0].content.includes(secret), false, 'A memória curta remove padrões de chaves')
assert.match(__aiContextTestUtils.redact('sk-abcdefghijklmnopqrstuvwxyz123456'), /segredo removido/)

const edits = []
const channel = {
  id:'audit-channel', type:ChannelType.GuildText,
  permissionOverwrites:{
    cache:new Map(),
    edit:async (_role, permissions) => { edits.push(permissions) },
  },
}
const guild = {
  id:'audit-lockdown-guild', roles:{ everyone:{ id:'audit-lockdown-guild' } },
  channels:{ cache:new Map([[channel.id, channel]]) },
  members:{ me:{ permissionsIn:() => ({ has:() => true }) } },
}
Database.clearServerLockdown(guild.id)
const locked = await activateServerLockdown(guild, 'owner')
assert.equal(locked.changed, 1)
assert.deepEqual(edits[0], { SendMessages:false, AddReactions:false })
const restored = await deactivateServerLockdown(guild, 'owner')
assert.equal(restored.restored, 1)
assert.deepEqual(edits[1], { SendMessages:null, AddReactions:null })
assert.equal(Database.getServerLockdown(guild.id), null)

console.log('Auditoria profunda: sessões cifradas, memória segura e lockdown restaurável validados.')
