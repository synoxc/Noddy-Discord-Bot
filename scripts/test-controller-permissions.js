import assert from 'node:assert/strict'
import { PermissionsBitField } from 'discord.js'
import { isAuthorizedController } from '../src/voice-manager.js'

const guild = { id: 'guild-a', ownerId: 'owner-a' }
const makeMember = (id, guildId = guild.id, permissions = 0n) => ({
  id,
  guild: { id: guildId },
  permissions: new PermissionsBitField(permissions),
})

assert.equal(isAuthorizedController(makeMember('owner-a'), guild), true)
assert.equal(isAuthorizedController(makeMember('admin-a', guild.id, PermissionsBitField.Flags.Administrator), guild), true)
assert.equal(isAuthorizedController(makeMember('mod-a', guild.id, PermissionsBitField.Flags.ModerateMembers), guild), false)
assert.equal(isAuthorizedController(makeMember('member-a'), guild), false)
assert.equal(isAuthorizedController(makeMember('owner-a', 'guild-b'), guild), false)
console.log('Permissões de voz: apenas dono/admin da guild, sem IDs globais fixos ou acesso cross-guild.')
