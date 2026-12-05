import { ChannelType, PermissionsBitField } from 'discord.js'
import { Database } from '../core/database.js'
import { botHasPermission } from '../core/permissions.js'

const SEND = PermissionsBitField.Flags.SendMessages
const REACT = PermissionsBitField.Flags.AddReactions

function permissionState(overwrite, flag) {
  if (!overwrite) return null
  if (overwrite.allow.has(flag)) return true
  if (overwrite.deny.has(flag)) return false
  return null
}

function manageableTextChannels(guild) {
  return [...guild.channels.cache.values()].filter((channel) =>
    channel.type === ChannelType.GuildText
    && channel.permissionOverwrites
    && botHasPermission(guild, PermissionsBitField.Flags.ManageRoles, channel)
  )
}

export async function activateServerLockdown(guild, actorId) {
  if (Database.getServerLockdown(guild.id)) throw new Error('O servidor já está em lockdown.')
  const channels = manageableTextChannels(guild)
  const snapshot = channels.map((channel) => {
    const overwrite = channel.permissionOverwrites.cache.get(guild.roles.everyone.id)
    return {
      channelId: channel.id,
      sendMessages: permissionState(overwrite, SEND),
      addReactions: permissionState(overwrite, REACT),
    }
  })
  Database.saveServerLockdown(guild.id, actorId, snapshot)

  const results = await Promise.allSettled(channels.map((channel) => channel.permissionOverwrites.edit(
    guild.roles.everyone,
    { SendMessages: false, AddReactions: false },
    { reason: `Lockdown do Noddy ativado por ${actorId}` },
  )))
  const changed = results.filter((result) => result.status === 'fulfilled').length
  if (!changed) {
    Database.clearServerLockdown(guild.id)
    throw new Error('O Noddy não conseguiu bloquear nenhum canal de texto.')
  }
  return { changed, failed: results.length - changed }
}

export async function deactivateServerLockdown(guild, actorId) {
  const lockdown = Database.getServerLockdown(guild.id)
  if (!lockdown) throw new Error('Não existe um lockdown ativo neste servidor.')
  const results = await Promise.allSettled(lockdown.snapshot.map(async (entry) => {
    const channel = guild.channels.cache.get(entry.channelId)
    if (!channel?.permissionOverwrites) return
    await channel.permissionOverwrites.edit(
      guild.roles.everyone,
      { SendMessages: entry.sendMessages, AddReactions: entry.addReactions },
      { reason: `Lockdown do Noddy terminado por ${actorId}` },
    )
  }))
  const restored = results.filter((result) => result.status === 'fulfilled').length
  Database.clearServerLockdown(guild.id)
  return { restored, failed: results.length - restored }
}

async function safeFetch(factory, fallback = []) {
  try {
    const value = await factory()
    return value
  } catch {
    return fallback
  }
}

export async function getServerControlSnapshot(guild) {
  const [bans, invites, integrations, audit] = await Promise.all([
    safeFetch(() => guild.bans.fetch({ limit: 50 })),
    safeFetch(() => guild.invites.fetch()),
    safeFetch(() => guild.fetchIntegrations()),
    safeFetch(() => guild.fetchAuditLogs({ limit: 30 }), { entries: new Map() }),
  ])
  const auditEntries = [...(audit.entries?.values?.() || [])].map((entry) => ({
    id: entry.id,
    action: String(entry.action),
    executor: entry.executor?.tag || entry.executor?.username || entry.executorId || 'Sistema',
    target: entry.target?.tag || entry.target?.name || entry.targetId || null,
    reason: entry.reason || null,
    createdAt: entry.createdTimestamp,
  }))

  return {
    lockdown: Boolean(Database.getServerLockdown(guild.id)),
    profile: {
      name: guild.name,
      ownerId: guild.ownerId,
      description: guild.description || null,
      verificationLevel: String(guild.verificationLevel),
      preferredLocale: guild.preferredLocale,
      premiumTier: guild.premiumTier,
      boosts: guild.premiumSubscriptionCount || 0,
      features: [...guild.features],
    },
    counts: {
      members: guild.memberCount || 0,
      channels: guild.channels.cache.size,
      roles: Math.max(0, guild.roles.cache.size - 1),
      emojis: guild.emojis.cache.size,
      stickers: guild.stickers.cache.size,
      bans: bans.size || 0,
      invites: invites.size || 0,
      integrations: integrations.size || 0,
    },
    channels: [...guild.channels.cache.values()].filter((channel) => !channel.isThread?.()).map((channel) => ({ id: channel.id, name: channel.name, type: channel.type, parentId: channel.parentId || null })),
    roles: [...guild.roles.cache.values()].filter((role) => role.id !== guild.id).sort((a, b) => b.position - a.position).map((role) => ({ id: role.id, name: role.name, color: role.hexColor, members: role.members.size, managed: role.managed, position: role.position })),
    emojis: [...guild.emojis.cache.values()].map((emoji) => ({ id: emoji.id, name: emoji.name, animated: emoji.animated })),
    stickers: [...guild.stickers.cache.values()].map((sticker) => ({ id: sticker.id, name: sticker.name })),
    integrations: [...(integrations.values?.() || [])].map((item) => ({ id: item.id, name: item.name, type: item.type, enabled: item.enabled !== false })),
    invites: [...(invites.values?.() || [])].slice(0, 50).map((invite) => ({ code: invite.code, channelId: invite.channelId, uses: invite.uses || 0, maxUses: invite.maxUses || 0, expiresAt: invite.expiresTimestamp || null })),
    bans: [...(bans.values?.() || [])].slice(0, 50).map((ban) => ({ userId: ban.user.id, tag: ban.user.tag, reason: ban.reason || null })),
    audit: auditEntries,
  }
}
