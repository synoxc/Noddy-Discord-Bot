import { PermissionsBitField } from 'discord.js'

export function accessLevel(member) {
  if (!member) return 'MEMBER'
  if (member.id === member.guild.ownerId) return 'OWNER'
  if (member.permissions.has(PermissionsBitField.Flags.Administrator)) return 'ADMIN'
  if (member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return 'MODERATOR'
  if (member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return 'STAFF'
  return 'MEMBER'
}

export function canManageTarget(actor, target, requiredPermission) {
  if (!actor || !target || actor.guild?.id !== target.guild?.id) return false
  if (actor.id === target.id || target.id === actor.guild?.ownerId) return false
  if (!actor.permissions?.has(requiredPermission)) return false
  if (actor.id === actor.guild.ownerId) return true
  return Boolean(actor.roles?.highest && target.roles?.highest && actor.roles.highest.comparePositionTo(target.roles.highest) > 0)
}

// Comandos estruturais (/server-blueprint, /server-reset, /server-undo-last)
// requerem a permissão nativa de Administrador ou ser o Dono do servidor.
export function canUseStructuralCommands(member) {
  if (!member) return false
  if (member.id === member.guild.ownerId) return true
  return member.permissions.has(PermissionsBitField.Flags.Administrator)
}

export function botHasPermission(guild, permission, channel = null) {
  const bot = guild?.members?.me
  if (!bot) return false
  const permissions = channel ? bot.permissionsIn(channel) : bot.permissions
  return Boolean(permissions?.has(permission))
}

export function canBotManageRole(guild, role) {
  const bot = guild?.members?.me
  if (!bot || !role || role.id === guild.id || role.managed) return false
  if (!bot.permissions.has(PermissionsBitField.Flags.ManageRoles)) return false
  return bot.roles.highest.comparePositionTo(role) > 0
}

export function canBotManageMember(guild, target, permission) {
  const bot = guild?.members?.me
  if (!bot || !target || target.guild?.id !== guild.id || target.id === guild.ownerId || target.id === bot.id) return false
  if (!bot.permissions.has(permission)) return false
  return bot.roles.highest.comparePositionTo(target.roles.highest) > 0
}
