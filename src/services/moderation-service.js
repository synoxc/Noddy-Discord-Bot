import { PermissionsBitField } from 'discord.js'
import { canBotManageMember, canManageTarget } from '../core/permissions.js'
import { Database } from '../core/database.js'
import { ModerationMemory } from './moderation-memory.js'

function summarizeReason(reason) {
  const cleaned = String(reason || 'Sem motivo').replace(/\s+/g, ' ').trim()
  return cleaned.length <= 120 ? cleaned : `${cleaned.slice(0, 120)}…`
}

export function canBotModerateTarget(guild, target) {
  const bot = guild?.members?.me
  if (!bot || !target || target.guild?.id !== guild.id || target.id === guild.ownerId || target.id === bot.id) return false
  if (!bot.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return false
  return bot.roles.highest.comparePositionTo(target.roles.highest) > 0
}

async function targetMember(guild, query) {
  const id = String(query).replace(/[^0-9]/g, '')
  if (id) return guild.members.fetch(id).catch(() => null)
  const members = await guild.members.fetch()
  const needle = String(query).toLocaleLowerCase('pt-PT').trim()
  const matches = members.filter((member) => [member.displayName, member.user.username].some((name) => name.toLocaleLowerCase('pt-PT').includes(needle)))
  return matches.size === 1 ? matches.first() : null
}

export const ModerationService = {
  async warn({ guild, actor, target, reason = 'Sem motivo indicado' }) {
    const member = await targetMember(guild, target)
    if (!member) return { ok: false, message: 'Membro não encontrado ou ambíguo.' }
    if (!canManageTarget(actor, member, PermissionsBitField.Flags.ModerateMembers)) return { ok: false, message: 'Sem permissão ou posição para advertir este membro.' }
    const dmSent = await member.send({
      content: `⚠️ Recebeste uma advertência em **${guild.name}**.\n**Motivo:** ${summarizeReason(reason)}\nSe precisares de esclarecer a situação, contacta a equipa do servidor.`,
      allowedMentions: { parse: [] },
    }).then(() => true).catch(() => false)
    Database.logModeration({ guildId: guild.id, actorId: actor.id, targetId: member.id, action: 'WARN', reason })
    ModerationMemory.record({ guildId: guild.id, userId: member.id, eventType: 'action', summary: `Advertência: ${summarizeReason(reason)}`, action: 'warn', confidence: 1, moderatorId: actor.id, source: 'warn', reason: 'Advertência registada por um moderador' })
    return { ok: true, message: `Advertência registada para ${member.user.tag}.${dmSent ? ' O membro recebeu uma mensagem privada.' : ' Não foi possível enviar mensagem privada.'}` }
  },
  async timeout({ guild, actor, target, minutes, reason = 'Sem motivo indicado' }) {
    const member = await targetMember(guild, target)
    if (!member) return { ok: false, message: 'Membro não encontrado ou ambíguo.' }
    if (!canManageTarget(actor, member, PermissionsBitField.Flags.ModerateMembers)) return { ok: false, message: 'Sem permissão ou posição para aplicar timeout a este membro.' }
    if (!canBotModerateTarget(guild, member)) return { ok: false, message: 'O cargo ou as permissões do bot não permitem moderar este membro.' }
    const duration = Math.min(Math.max(Number(minutes), 1), 40320) * 60000
    await member.timeout(duration, reason)
    Database.logModeration({ guildId: guild.id, actorId: actor.id, targetId: member.id, action: 'TIMEOUT', reason })
    ModerationMemory.record({
      guildId: guild.id,
      userId: member.id,
      eventType: 'action',
      summary: `Timeout de ${minutes} min aplicado. Motivo: ${summarizeReason(reason)}`,
      action: 'timeout',
      confidence: 1,
      moderatorId: actor.id,
      source: 'timeout',
      facts: { minutes },
      reason: 'Ação de moderação registada automaticamente',
    })
    return { ok: true, message: `Timeout aplicado a ${member.user.tag} por ${minutes} minutos.` }
  },
  async removeTimeout({ guild, actor, target }) {
    const member = await targetMember(guild, target)
    if (!member) return { ok: false, message: 'Membro não encontrado ou ambíguo.' }
    if (!canManageTarget(actor, member, PermissionsBitField.Flags.ModerateMembers)) return { ok: false, message: 'Sem permissão ou posição para remover este timeout.' }
    if (!canBotModerateTarget(guild, member)) return { ok: false, message: 'O cargo ou as permissões do bot não permitem moderar este membro.' }
    await member.timeout(null, 'Timeout removido por um moderador')
    Database.logModeration({ guildId: guild.id, actorId: actor.id, targetId: member.id, action: 'REMOVE_TIMEOUT' })
    ModerationMemory.record({
      guildId: guild.id,
      userId: member.id,
      eventType: 'action',
      summary: 'Timeout removido pelo moderador',
      action: 'remove_timeout',
      confidence: 1,
      moderatorId: actor.id,
      source: 'remove_timeout',
      reason: 'Ação de moderação registada automaticamente',
    })
    return { ok: true, message: `Timeout removido de ${member.user.tag}.` }
  },
  async kick({ guild, actor, target, reason = 'Sem motivo indicado' }) {
    const member = await targetMember(guild, target)
    if (!member) return { ok: false, message: 'Membro não encontrado ou ambíguo.' }
    if (!canManageTarget(actor, member, PermissionsBitField.Flags.KickMembers)) return { ok: false, message: 'Sem permissão ou posição para expulsar este membro.' }
    if (!canBotManageMember(guild, member, PermissionsBitField.Flags.KickMembers)) return { ok: false, message: 'O cargo ou as permissões do Nodi não permitem expulsar este membro.' }
    await member.kick(reason)
    Database.logModeration({ guildId: guild.id, actorId: actor.id, targetId: member.id, action: 'KICK', reason })
    ModerationMemory.record({ guildId: guild.id, userId: member.id, eventType: 'action', summary: `Expulsão: ${summarizeReason(reason)}`, action: 'kick', confidence: 1, moderatorId: actor.id, source: 'kick', reason: 'Expulsão registada por um moderador' })
    return { ok: true, message: `${member.user.tag} foi expulso do servidor.` }
  },
  async ban({ guild, actor, target, reason = 'Sem motivo indicado', deleteDays = 0 }) {
    const member = await targetMember(guild, target)
    if (!member) return { ok: false, message: 'Membro não encontrado ou ambíguo.' }
    if (!canManageTarget(actor, member, PermissionsBitField.Flags.BanMembers)) return { ok: false, message: 'Sem permissão ou posição para banir este membro.' }
    if (!canBotManageMember(guild, member, PermissionsBitField.Flags.BanMembers)) return { ok: false, message: 'O cargo ou as permissões do Nodi não permitem banir este membro.' }
    const days = Math.min(Math.max(Number(deleteDays) || 0, 0), 7)
    await member.ban({ reason, deleteMessageSeconds: days * 86400 })
    Database.logModeration({ guildId: guild.id, actorId: actor.id, targetId: member.id, action: 'BAN', reason })
    ModerationMemory.record({ guildId: guild.id, userId: member.id, eventType: 'action', summary: `Banimento: ${summarizeReason(reason)}`, action: 'ban', confidence: 1, moderatorId: actor.id, source: 'ban', facts: { deleteDays: days }, reason: 'Banimento registado por um moderador' })
    return { ok: true, message: `${member.user.tag} foi banido do servidor.` }
  },
  async unban({ guild, actor, targetId, reason = 'Sem motivo indicado' }) {
    const id = String(targetId || '').replace(/[^0-9]/g, '')
    if (!/^\d{17,20}$/.test(id)) return { ok: false, message: 'Indica um ID de utilizador válido.' }
    if (!actor?.permissions?.has(PermissionsBitField.Flags.BanMembers)) return { ok: false, message: 'Precisas da permissão **Banir membros**.' }
    if (!guild.members.me?.permissions?.has(PermissionsBitField.Flags.BanMembers)) return { ok: false, message: 'O Nodi não tem permissão para remover banimentos.' }
    const ban = await guild.bans.fetch(id).catch(() => null)
    if (!ban) return { ok: false, message: 'Esse utilizador não está banido neste servidor.' }
    await guild.members.unban(id, reason)
    Database.logModeration({ guildId: guild.id, actorId: actor.id, targetId: id, action: 'UNBAN', reason })
    return { ok: true, message: `${ban.user.tag} foi desbanido do servidor.` }
  },
}
