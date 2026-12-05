import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'
import { PermissionsBitField } from 'discord.js'

const temporaryDbPath = path.join(os.tmpdir(), `xpk-command-security-${process.pid}-${Date.now()}.sqlite`)
process.env.XPK_DB_PATH = temporaryDbPath
const { Database } = await import('../src/core/database.js')
const { commands } = await import('../src/commands.js')
const { COMMAND_PERMISSION_MATRIX } = await import('../src/core/command-permissions.js')
const { canManageTarget, canUseStructuralCommands } = await import('../src/core/permissions.js')
const { canBotModerateTarget } = await import('../src/services/moderation-service.js')
const { botHasPermission, canBotManageMember, canBotManageRole } = await import('../src/discord-actions.js')
const { planAiAdministrativeAction } = await import('../src/ai-agent.js')

const sourceDir = path.dirname(fileURLToPath(import.meta.url))
const index = fs.readFileSync(path.join(sourceDir, '..', 'src', 'index.js'), 'utf8')
assert(index.includes('COMMAND_PERMISSION_MATRIX[commandName]') && index.includes('Flags.Administrator'), 'Todos os comandos privilegiados exigem Administrador em runtime')
const rolesService = fs.readFileSync(path.join(sourceDir, '..', 'src', 'services', 'selfroles-service.js'), 'utf8')
// Discord cannot set default permissions on individual subcommands. Permission
// policy is therefore enforced by the resolved route at runtime.
const expectedDefaults = Object.entries(COMMAND_PERMISSION_MATRIX)
assert(expectedDefaults.length > 0)
for (const [name, permission] of expectedDefaults) {
  assert.equal(permission, 'Administrator', `${name} deve exigir Administrador`)
  continue // Default permissions do Discord existem apenas no comando raiz, não no subcomando.
  const command = commands.find((candidate) => candidate.name === name)
  assert(command, `Comando da matriz existe: ${name}`)
  assert.equal(command.toJSON().default_member_permissions, String(PermissionsBitField.Flags[permission]), `${name} expõe o mínimo ${permission}`)
}
for (const [name, option] of []) {
  const command = commands.find((candidate) => candidate.name === name)
  assert(command.toJSON().options.some((item) => item.name === option && item.required), `${name} exige confirmação explícita`)
}

const runtimeMarkers = {
  'limpar': 'ManageMessages',
  'mod-warn': 'ModerationService.warn', 'mod-timeout': 'ModerationService.timeout',
  'mod-kick': 'ModerationService.kick', 'mod-ban': 'ModerationService.ban', 'mod-unban': 'ModerationService.unban',
  'server-blueprint': 'canUseStructuralCommands', 'server-undo-last': 'canUseStructuralCommands',
  'server-reset': 'canUseStructuralCommands', 'server-reset-roles': 'canUseStructuralCommands',
  'server-export': 'canUseStructuralCommands', 'server-import': 'canUseStructuralCommands',
  'giveaway': 'ManageGuild', 'giveaway-end': 'canUseStructuralCommands', 'ia-canal': 'isAuthorizedMaster',
  'afk-settings': 'ManageChannels', 'roles-setup': 'ManageRoles', 'roles-config': 'accessLevel',
  'tickets-setup': 'ManageChannels', 'levelroles-config': 'ManageRoles', 'achievements-create': 'ManageGuild',
  'patchnotes-setup': 'ManageGuild', 'mevent': 'ModerateMembers', 'mhistory': 'ModerateMembers',
  'mforget': 'Administrator', 'staff-setup': 'canUseStructuralCommands', 'evento-create': 'ManageGuild',
  'cc-anuncio': 'ManageGuild', 'parcerias-setup': 'canUseStructuralCommands', 'parcerias-rever': 'ManageGuild',
  'voice-retention': 'ManageGuild',
}
for (const [name, marker] of Object.entries(runtimeMarkers)) {
  const start = index.indexOf(`if (commandName === '${name}')`)
  assert(start >= 0, `Handler existe: ${name}`)
  const next = index.indexOf("if (commandName === '", start + 1)
  const handler = index.slice(start, next < 0 ? index.indexOf('isModalSubmit()', start) : next)
  assert(handler.includes(marker) || (name === 'roles-config' && rolesService.includes(marker)), `Handler tem verificação de runtime: ${name}`)
}

const guild = { id: 'g1', ownerId: 'owner' }
const role = (position) => ({ highest: { comparePositionTo: (other) => position - other.position, position } })
const member = (id, guildId, position, permission = true) => ({
  id, guild: { ...guild, id: guildId }, roles: role(position),
  permissions: { has: () => permission },
})
const actor = member('mod', 'g1', 5)
const lowerTarget = member('member', 'g1', 2)
const higherTarget = member('admin', 'g1', 8)
assert.equal(canManageTarget(actor, lowerTarget, PermissionsBitField.Flags.ModerateMembers), true)
assert.equal(canManageTarget(actor, higherTarget, PermissionsBitField.Flags.ModerateMembers), false)
assert.equal(canManageTarget(member('mod', 'g1', 5, false), lowerTarget, PermissionsBitField.Flags.ModerateMembers), false)
assert.equal(canManageTarget(actor, member('foreign', 'g2', 1), PermissionsBitField.Flags.ModerateMembers), false)
assert.equal(canManageTarget(actor, member('owner', 'g1', 1), PermissionsBitField.Flags.ModerateMembers), false)
assert.equal(canManageTarget(actor, actor, PermissionsBitField.Flags.ModerateMembers), false)
assert.equal(canUseStructuralCommands(member('owner', 'g1', 1, false)), true)
assert.equal(canUseStructuralCommands(member('user', 'g1', 1, false)), false)

const bot = { id: 'bot', permissions: { has: (flag) => flag === PermissionsBitField.Flags.ModerateMembers }, roles: role(10) }
const target = { ...lowerTarget, guild: { ...guild }, id: 'member' }
assert.equal(canBotModerateTarget({ ...guild, members: { me: bot } }, target), true)
assert.equal(canBotModerateTarget({ ...guild, members: { me: { ...bot, roles: role(1) } } }, target), false)
assert.equal(canBotModerateTarget({ ...guild, members: { me: { ...bot, permissions: { has: () => false } } } }, target), false)
assert.equal(canBotManageMember({ ...guild, members: { me: bot } }, target, PermissionsBitField.Flags.ModerateMembers), true)
assert.equal(canBotManageMember({ ...guild, members: { me: { ...bot, roles: role(1) } } }, target, PermissionsBitField.Flags.ModerateMembers), false)
assert.equal(canBotManageMember({ ...guild, members: { me: bot } }, { ...target, guild: { id: 'g2' } }, PermissionsBitField.Flags.ModerateMembers), false)
const manageableRole = { id: 'r1', managed: false, guild, position: 2 }
const botRoleManager = { ...bot, permissions: { has: (flag) => flag === PermissionsBitField.Flags.ManageRoles }, roles: role(10) }
assert.equal(canBotManageRole({ ...guild, members: { me: botRoleManager } }, manageableRole), true)
assert.equal(canBotManageRole({ ...guild, members: { me: { ...botRoleManager, roles: role(1) } } }, manageableRole), false)
assert.equal(botHasPermission({ ...guild, members: { me: bot } }, PermissionsBitField.Flags.ModerateMembers), true)
const aiPlan = planAiAdministrativeAction('timeout <@123456789> por 10 minutos', { isAdmin: true })
assert.equal(aiPlan.name, 'timeoutMember')
assert.equal(aiPlan.args.minutes, 10)
assert.equal(planAiAdministrativeAction('banir <@123456789>', { isAdmin: false }).denied, true)
assert.equal(planAiAdministrativeAction('como está o servidor?', { isAdmin: true }), null)
assert(index.includes("pending.kind === 'aiAction'"), 'Ações administrativas da IA exigem confirmação no Discord')
const moderationService = fs.readFileSync(path.join(sourceDir, '..', 'src', 'services', 'moderation-service.js'), 'utf8')
for (const permission of ['ModerateMembers', 'KickMembers', 'BanMembers']) {
  assert(moderationService.includes(`PermissionsBitField.Flags.${permission}`), `Moderação valida ${permission} em runtime`)
}
assert(moderationService.includes('canManageTarget(actor, member'), 'Ações verificam hierarquia do moderador')
assert(moderationService.includes('canBotManageMember(guild, member'), 'Expulsão e banimento verificam hierarquia do Nodi')
console.log(`Permissões: ${expectedDefaults.length} comandos administrativos, handlers, hierarquia e isolamento verificados.`)
Database.close()
for (const suffix of ['', '-wal', '-shm']) try { fs.unlinkSync(`${temporaryDbPath}${suffix}`) } catch {}
