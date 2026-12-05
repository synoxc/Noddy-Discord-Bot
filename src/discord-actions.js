import {
  ChannelType,
  PermissionsBitField,
  EmbedBuilder,
} from 'discord.js'
import { ModerationMemory } from './services/moderation-memory.js'
import { Database } from './core/database.js'
import { botHasPermission, canBotManageMember, canBotManageRole } from './core/permissions.js'

export { botHasPermission, canBotManageMember, canBotManageRole } from './core/permissions.js'

/**
 * Módulo de Execução de Ações no Discord
 * Executa comandos solicitados pela IA ou pelo utilizador em tempo real.
 */

// Detecta o estilo visual dominante dos canais de uma categoria (ou da guild),
// para imitar o mesmo formato de emoji + separador + capitalização que já existe.
export function detectChannelStyle(guild, categoryName = null) {
  const candidates = []
  if (categoryName) {
    const category = guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase().includes(categoryName.toLowerCase())
    )
    for (const ch of guild.channels.cache.values()) {
      if (ch.parentId === category?.id) candidates.push(ch.name)
    }
  }
  // Se a categoria nao encontrou canais, usa todos os canais de texto/voz da guild.
  if (candidates.length === 0) {
    for (const ch of guild.channels.cache.values()) {
      if (ch.type === ChannelType.GuildText || ch.isVoiceBased()) candidates.push(ch.name)
    }
  }

  const style = { emoji: '', separator: '・', uppercase: false }
  const SEPARATOR = '‧₊˚⋆彡'

  const withSep = candidates.filter((n) => n.includes(SEPARATOR))
  const withDot = candidates.filter((n) => n.includes('・'))
  const withDash = candidates.filter((n) => n.includes('-'))

  let pool
  if (withSep.length > 0) {
    style.separator = SEPARATOR
    pool = withSep
  } else if (withDot.length > 0) {
    style.separator = '・'
    pool = withDot
  } else if (withDash.length > 0) {
    style.separator = '-'
    pool = withDash
  } else {
    pool = candidates
  }

  // Extrai o prefixo de emoji antes do separador (ex: "🎮・", "🔊‧₊˚⋆彡")
  const prefixMatches = pool
    .map((n) => n.split(/[^·─-]/)[0]?.match(/^\p{Extended_Pictographic}/u))
    .filter(Boolean)

  const emojiCounts = new Map()
  for (const m of prefixMatches) {
    const e = m[0]
    emojiCounts.set(e, (emojiCounts.get(e) || 0) + 1)
  }
  const topEmoji = [...emojiCounts.entries()].sort((a, b) => b[1] - a[1])[0]
  if (topEmoji) style.emoji = topEmoji[0]

  // Aplica o mesmo estilo de maiúsculas/minúsculas dos canais irmãos: se a
  // maioria comeca em maiuscula ou e totalmente maiuscula, imita.
  const upper = pool.filter((n) => n === n.toUpperCase())
  const lower = pool.filter((n) => n === n.toLowerCase() && /[a-z]/.test(n))
  if (upper.length > pool.length / 2) style.uppercase = true
  else if (lower.length > pool.length / 2) style.uppercase = false

  return style
}

// Formata o nome de um canal seguindo o estilo detetado.
export function formatChannelName(rawName, style) {
  let cleaned = rawName.trim().replace(/\s+/g, '-').toLowerCase()

  // Se o estilo usa maiúsculas no primeiro caracter da parte central, capitaliza.
  if (style.uppercase && cleaned.length > 0) {
    cleaned = cleaned.charAt(0).toUpperCase() + cleaned.slice(1)
  }

  const separator = style.separator
  // Remove eventual prefixo de emoji que ja tenha sido colocado pelo utilizador.
  const core = cleaned.replace(/^\p{Extended_Pictographic}/u, '').replace(/^[·─-]/, '')
  return `${style.emoji}${separator}${core}`
}

// Sugere um emoji relevante para um nome de canal/estrutura usando a base de
// dados de conhecimento (jogos/canais). Fallback: 🔊 voz, 💬 texto, 📁 categoria.
export function suggestChannelEmoji(name, type = 'text') {
  const lower = String(name || '').toLowerCase()
  const knowledge = Database?.getBlueprintKnowledge?.() || []
  let best = ''
  let bestScore = 0
  for (const row of knowledge) {
    const keyword = row.keyword.toLowerCase()
    if (keyword && lower.includes(keyword) && keyword.length > bestScore) {
      best = row.value
      bestScore = keyword.length
    }
  }
  if (best) return best
  if (type === 'voice' || type === 'voz') return '🔊'
  if (type === 'category' || type === 'categoria') return '📁'
  return '💬'
}

// Resolução auxiliar de membros por menção, ID ou nome
async function resolveMember(guild, userQuery) {
  if (!userQuery) return null
  const cleaned = userQuery.replace(/[<@!>]/g, '').trim()
  try {
    const byId = await guild.members.fetch(cleaned).catch(() => null)
    if (byId) return byId
  } catch {}

  const members = await guild.members.fetch().catch(() => null)
  if (!members) return null
  const lowerQuery = userQuery.toLowerCase().replace('@', '').trim()
  return (
    members.find(
      (m) =>
        m.user.username.toLowerCase() === lowerQuery ||
        m.displayName.toLowerCase() === lowerQuery ||
        m.user.tag.toLowerCase() === lowerQuery
    ) || null
  )
}

// Resolução auxiliar de canais por menção, ID ou nome
function resolveChannel(guild, channelQuery) {
  if (!channelQuery) return null
  const cleaned = channelQuery.replace(/[<#>]/g, '').trim()
  const byId = guild.channels.cache.get(cleaned)
  if (byId) return byId

  const lower = channelQuery.toLowerCase().replace('#', '').trim()
  return (
    guild.channels.cache.find(
      (c) => c.name.toLowerCase() === lower || c.name.toLowerCase().includes(lower)
    ) || null
  )
}

// Resolução auxiliar de cargos por menção, ID ou nome
function resolveRole(guild, roleQuery) {
  if (!roleQuery) return null
  const cleaned = roleQuery.replace(/[<@&>]/g, '').trim()
  const byId = guild.roles.cache.get(cleaned)
  if (byId) return byId

  const lower = roleQuery.toLowerCase().replace('@', '').trim()
  return (
    guild.roles.cache.find(
      (r) => r.name.toLowerCase() === lower || r.name.toLowerCase().includes(lower)
    ) || null
  )
}

// Resolução de cores
function resolveColor(colorName) {
  if (!colorName) return '#5865F2'
  const colors = {
    vermelho: '#ED4245',
    azul: '#3498DB',
    verde: '#57F287',
    amarelo: '#FEE75C',
    roxo: '#9B59B6',
    preto: '#23272A',
    branco: '#FFFFFF',
    laranja: '#E67E22',
    dourado: '#F1C40F',
    rosa: '#E91E63',
    ciano: '#1ABC9C',
  }
  const lower = colorName.toLowerCase().trim()
  if (colors[lower]) return colors[lower]
  if (colorName.startsWith('#')) return colorName
  return '#5865F2'
}

export const DiscordActions = {
  // 0. Criar Categoria
  async createCategory(guild, { name }) {
    try {
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageChannels)) return { success: false, message: 'O bot não tem permissão para gerir canais.' }
      const category = await guild.channels.create({
        name: name,
        type: ChannelType.GuildCategory,
      })
      return {
        success: true,
        message: `Categoria ${category.name} criada.`,
        categoryId: category.id,
      }
    } catch (err) {
      return { success: false, message: `Erro ao criar categoria: ${err.message}` }
    }
  },

  // 1. Criar Canal (Texto ou Voz)
  async createChannel(guild, { name, type = 'text', categoryName = null }) {
    try {
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageChannels)) return { success: false, message: 'O bot não tem permissão para gerir canais.' }
      const isVoice =
        type.toLowerCase() === 'voice' || type.toLowerCase() === 'voz'
      const channelType = isVoice ? ChannelType.GuildVoice : ChannelType.GuildText

      let parent = null
      if (categoryName) {
        parent = guild.channels.cache.find(
          (c) =>
            c.type === ChannelType.GuildCategory &&
            c.name.toLowerCase().includes(categoryName.toLowerCase())
        )
      }

      // Aplica o estilo visual dos canais existentes (separador + maiúsculas)
      const style = detectChannelStyle(guild, categoryName)
      // Garante sempre um emoji: o do estilo do servidor, ou um sugerido
      // pela base de conhecimento (jogos/canais), senão 🔊/💬.
      if (!style.emoji) style.emoji = suggestChannelEmoji(name, type)
      const formattedName = formatChannelName(name, style)

      const channel = await guild.channels.create({
        name: formattedName,
        type: channelType,
        parent: parent ? parent.id : undefined,
      })

      return {
        success: true,
        message: `Canal **#${channel.name}** (<#${channel.id}>) criado com sucesso${
          parent ? ` na categoria **${parent.name}**` : ''
        }!`,
        channelId: channel.id,
      }
    } catch (err) {
      return { success: false, message: `Erro ao criar canal: ${err.message}` }
    }
  },

  // 1.1 Renomear Canal/Categoria (voz, texto ou categoria)
  async renameChannel(guild, { channelQuery, newName }) {
    try {
      const channel = resolveChannel(guild, channelQuery)
      if (!channel) {
        return { success: false, message: `Não encontrei o canal/categoria "${channelQuery}".` }
      }
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageChannels, channel)) return { success: false, message: 'O bot não pode gerir este canal.' }
      if (!newName) {
        return { success: false, message: 'Especifica o novo nome.' }
      }
      const isCategory = channel.type === ChannelType.GuildCategory
      let targetName = newName.trim().slice(0, 90)
      if (!isCategory) {
        const style = detectChannelStyle(guild, null)
        if (!style.emoji) style.emoji = suggestChannelEmoji(newName, channel.isVoiceBased() ? 'voice' : 'text')
        const hasEmoji = /^\p{Extended_Pictographic}/u.test(targetName)
        if (!hasEmoji) targetName = formatChannelName(targetName, style)
      }
      const oldName = channel.name
      await channel.setName(targetName)
      return {
        success: true,
        message: `✏️ **${isCategory ? 'Categoria' : 'Canal'}** \`${oldName}\` renomeado(a) para **${channel.name}**!`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao renomear: ${err.message}` }
    }
  },

  // 2. Apagar Canal
  async deleteChannel(guild, { channelQuery }) {
    try {
      const channel = resolveChannel(guild, channelQuery)
      if (!channel) {
        return { success: false, message: `Não encontrei o canal "${channelQuery}".` }
      }
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageChannels, channel)) return { success: false, message: 'O bot não pode gerir este canal.' }
      const channelName = channel.name
      await channel.delete('Solicitado via Agente de IA')
      return { success: true, message: `Canal **#${channelName}** apagado com sucesso!` }
    } catch (err) {
      return { success: false, message: `Erro ao apagar canal: ${err.message}` }
    }
  },

  // 3. Criar Cargo
  async createRole(guild, { name, color = null, mentionable = false }) {
    try {
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageRoles)) return { success: false, message: 'O bot não tem permissão para gerir cargos.' }
      const hex = resolveColor(color)
      const role = await guild.roles.create({
        name: name,
        color: hex,
        mentionable: mentionable,
        reason: 'Criado pelo Agente IA',
      })
      return {
        success: true,
        message: `Cargo **@${role.name}** criado com a cor **${hex}**!`,
        roleId: role.id,
      }
    } catch (err) {
      return { success: false, message: `Erro ao criar cargo: ${err.message}` }
    }
  },

  // 4. Atribuir Cargo a um Membro
  async assignRole(guild, { userQuery, roleQuery }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) {
        return { success: false, message: `Não encontrei o utilizador "${userQuery}".` }
      }

      const role = resolveRole(guild, roleQuery)
      if (!role) {
        return { success: false, message: `Não encontrei o cargo "${roleQuery}".` }
      }
      if (!canBotManageRole(guild, role) || member.roles.highest.comparePositionTo(guild.members.me.roles.highest) >= 0) return { success: false, message: 'O bot não pode atribuir este cargo devido às permissões ou hierarquia.' }

      await member.roles.add(role)
      return {
        success: true,
        message: `Cargo **@${role.name}** atribuído com sucesso a <@${member.id}>!`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao atribuir cargo: ${err.message}` }
    }
  },

  // 5. Remover Cargo de um Membro
  async removeRole(guild, { userQuery, roleQuery }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) {
        return { success: false, message: `Não encontrei o utilizador "${userQuery}".` }
      }

      const role = resolveRole(guild, roleQuery)
      if (!role) {
        return { success: false, message: `Não encontrei o cargo "${roleQuery}".` }
      }
      if (!canBotManageRole(guild, role) || member.roles.highest.comparePositionTo(guild.members.me.roles.highest) >= 0) return { success: false, message: 'O bot não pode remover este cargo devido às permissões ou hierarquia.' }

      await member.roles.remove(role)
      return {
        success: true,
        message: `Cargo **@${role.name}** removido de <@${member.id}>!`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao remover cargo: ${err.message}` }
    }
  },

  // 6. Limpar / Purgar Mensagens
  async purgeMessages(channel, { count = 10 }) {
    try {
      if (!channel?.guild || !botHasPermission(channel.guild, PermissionsBitField.Flags.ManageMessages, channel)) return { success: false, message: 'O bot não tem permissão para apagar mensagens neste canal.' }
      const amount = Math.min(Math.max(parseInt(count, 10) || 10, 1), 100)
      const deleted = await channel.bulkDelete(amount, true)
      return {
        success: true,
        message: `🧹 Apaguei **${deleted.size}** mensagens neste canal.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao apagar mensagens: ${err.message}` }
    }
  },

  // 7. Trancar Canal (Lockdown)
  async lockChannel(guild, { channelQuery }) {
    try {
      const target = resolveChannel(guild, channelQuery)
      if (!target) return { success: false, message: `Canal não encontrado.` }
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageRoles, target)) return { success: false, message: 'O bot não pode alterar as permissões deste canal.' }

      await target.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: false,
        AddReactions: false,
      })

      return {
        success: true,
        message: `🔒 Canal <#${target.id}> **trancado**! Membros normais já não podem enviar mensagens.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao trancar canal: ${err.message}` }
    }
  },

  // 8. Destrancar Canal (Unlock)
  async unlockChannel(guild, { channelQuery }) {
    try {
      const target = resolveChannel(guild, channelQuery)
      if (!target) return { success: false, message: `Canal não encontrado.` }
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageRoles, target)) return { success: false, message: 'O bot não pode alterar as permissões deste canal.' }

      await target.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: true,
        AddReactions: true,
      })

      return {
        success: true,
        message: `🔓 Canal <#${target.id}> **destrancado** com sucesso!`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao destrancar canal: ${err.message}` }
    }
  },

  // 9. Timeout / Castigo Temporário
  async timeoutMember(guild, { userQuery, minutes = 10, reason = 'Sem motivo especificado' }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: `Utilizador não encontrado.` }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.ModerateMembers)) return { success: false, message: 'O bot não pode moderar este membro devido às permissões ou hierarquia.' }

      const durationMs = (parseInt(minutes, 10) || 10) * 60 * 1000
      await member.timeout(durationMs, reason)

      ModerationMemory.record({
        guildId: guild.id,
        userId: member.id,
        eventType: 'action',
        summary: `Timeout de ${minutes} min aplicado. Motivo: ${reason}`,
        action: 'timeout',
        confidence: 1,
        source: 'ia',
        reason: 'Ação de moderação registada automaticamente pela IA',
      })

      return {
        success: true,
        message: `⏳ <@${member.id}> recebeu um timeout de **${minutes} minutos** (Motivo: *${reason}*).`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao aplicar timeout: ${err.message}` }
    }
  },

  // 10. Remover timeout / silenciamento temporario
  async removeTimeout(guild, { userQuery }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: 'Utilizador nao encontrado.' }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.ModerateMembers)) return { success: false, message: 'O bot não pode moderar este membro devido às permissões ou hierarquia.' }

      await member.timeout(null, 'Timeout removido pelo Agente IA')

      ModerationMemory.record({
        guildId: guild.id,
        userId: member.id,
        eventType: 'action',
        summary: 'Timeout removido pela IA',
        action: 'remove_timeout',
        confidence: 1,
        source: 'ia',
        reason: 'Ação de moderação registada automaticamente pela IA',
      })

      return {
        success: true,
        message: `Timeout removido de <@${member.id}>.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao remover timeout: ${err.message}` }
    }
  },

  // 11. Expulsar Membro (Kick)
  async kickMember(guild, { userQuery, reason = 'Expulso pela administração via Agente IA' }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: `Utilizador não encontrado.` }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.KickMembers)) return { success: false, message: 'O bot não pode expulsar este membro devido às permissões ou hierarquia.' }

      const username = member.user.tag
      await member.kick(reason)

      ModerationMemory.record({
        guildId: guild.id,
        userId: member.id,
        eventType: 'action',
        summary: `Kick aplicado. Motivo: ${reason}`,
        action: 'kick',
        confidence: 1,
        source: 'ia',
        reason: 'Ação de moderação registada automaticamente pela IA',
      })

      return {
        success: true,
        message: `👢 **${username}** foi expulso do servidor.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao expulsar membro: ${err.message}` }
    }
  },

  // 11. Enviar Anúncio Formatado em Embed
  async sendAnnouncement(guild, { channelQuery, title, description, color = '#5865F2' }) {
    try {
      const target = resolveChannel(guild, channelQuery)
      if (!target) return { success: false, message: `Canal não encontrado.` }
      if (!botHasPermission(guild, PermissionsBitField.Flags.SendMessages | PermissionsBitField.Flags.EmbedLinks, target)) return { success: false, message: 'O bot não pode publicar neste canal.' }

      const embed = new EmbedBuilder()
        .setTitle(title || '📢 Anúncio Oficial')
        .setDescription(description)
        .setColor(resolveColor(color))
        .setTimestamp()
        .setFooter({ text: 'XPK Gaming Community • Sistema Automático' })

      await target.send({ embeds: [embed] })

      return {
        success: true,
        message: `📢 Anúncio publicado com sucesso em <#${target.id}>!`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao enviar anúncio: ${err.message}` }
    }
  },

  // 12. Estatísticas do Servidor
  async getServerStats(guild) {
    try {
      const memberCount = guild.memberCount
      const channelCount = guild.channels.cache.size
      const roleCount = guild.roles.cache.size
      const boostCount = guild.premiumSubscriptionCount || 0
      const boostTier = guild.premiumTier

      return {
        success: true,
        message:
          `📊 **Estatísticas do Servidor ${guild.name}**:\n` +
          `• 👥 **Membros Totais:** ${memberCount}\n` +
          `• 💬 **Canais:** ${channelCount}\n` +
          `• 🛡️ **Cargos:** ${roleCount}\n` +
          `• 🚀 **Server Boosts:** ${boostCount} (Nível ${boostTier})`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao obter estatísticas: ${err.message}` }
    }
  },

  // 13. Mover um canal para outra categoria
  async moveChannel(guild, { channelQuery, categoryName = null }) {
    try {
      const channel = resolveChannel(guild, channelQuery)
      if (!channel) return { success: false, message: `Não encontrei o canal "${channelQuery}".` }
      if (!botHasPermission(guild, PermissionsBitField.Flags.ManageChannels, channel)) return { success: false, message: 'O bot não pode mover este canal.' }

      let category = null
      if (categoryName) {
        category = guild.channels.cache.find(
          (c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase().includes(categoryName.toLowerCase())
        )
        if (!category) return { success: false, message: `Não encontrei a categoria "${categoryName}".` }
      }

      await channel.setParent(category?.id || null)
      return {
        success: true,
        message: `Canal <#${channel.id}> movido${category ? ` para a categoria **${category.name}**` : ' para fora de categorias'}.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao mover canal: ${err.message}` }
    }
  },

  // 14. Banir membro (apenas para controladores autorizados)
  async banMember(guild, { userQuery, reason = 'Banido pela administração via Agente IA', deleteDays = 0 }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: `Não encontrei o utilizador "${userQuery}".` }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.BanMembers)) return { success: false, message: 'O bot não pode banir este membro devido às permissões ou hierarquia.' }

      const username = member.user.tag
      await member.ban({ reason, deleteMessageSeconds: Math.max(0, Number.parseInt(deleteDays, 10) || 0) * 86400 })

      ModerationMemory.record({
        guildId: guild.id,
        userId: member.id,
        eventType: 'action',
        summary: `Ban aplicado. Motivo: ${reason}`,
        action: 'ban',
        confidence: 1,
        source: 'ia',
        reason: 'Ação de moderação registada automaticamente pela IA',
      })

      return {
        success: true,
        message: `🔨 **${username}** foi banido do servidor.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao banir membro: ${err.message}` }
    }
  },

  // 15. Desconectar membro do canal de voz
  async disconnectMember(guild, { userQuery }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: `Não encontrei o utilizador "${userQuery}".` }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.MoveMembers)) return { success: false, message: 'O bot não pode mover este membro devido às permissões ou hierarquia.' }
      if (!member.voice.channelId) return { success: false, message: `<@${member.id}> não está num canal de voz.` }

      await member.voice.disconnect()
      return {
        success: true,
        message: `🔇 <@${member.id}> foi desconectado do canal de voz.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao desconectar membro: ${err.message}` }
    }
  },

  // 16. Mutar membro na call (server mute)
  async muteMember(guild, { userQuery, muted = true }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: `Não encontrei o utilizador "${userQuery}".` }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.MuteMembers)) return { success: false, message: 'O bot não pode alterar o estado de voz deste membro.' }
      if (!member.voice.channelId) return { success: false, message: `<@${member.id}> não está num canal de voz.` }

      await member.voice.setMute(Boolean(muted))
      return {
        success: true,
        message: muted ? `🔇 <@${member.id}> foi mutado na call.` : `🔊 <@${member.id}> foi desmutado na call.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao mutar membro: ${err.message}` }
    }
  },

  // 17. Desmutar membro na call
  async unmuteMember(guild, { userQuery }) {
    return this.muteMember(guild, { userQuery, muted: false })
  },

  // 18. Environar membro (apenas para controladores autorizados) — deafen opcional
  async deafenMember(guild, { userQuery, deafen = true }) {
    try {
      const member = await resolveMember(guild, userQuery)
      if (!member) return { success: false, message: `Não encontrei o utilizador "${userQuery}".` }
      if (!canBotManageMember(guild, member, PermissionsBitField.Flags.DeafenMembers)) return { success: false, message: 'O bot não pode alterar o estado de voz deste membro.' }
      if (!member.voice.channelId) return { success: false, message: `<@${member.id}> não está num canal de voz.` }

      await member.voice.setDeaf(Boolean(deafen))
      return {
        success: true,
        message: deafen ? `🔕 <@${member.id}> foi ensurdecido na call.` : `🔔 <@${member.id}> deixou de estar ensurdecido.`,
      }
    } catch (err) {
      return { success: false, message: `Erro ao ensurdecer membro: ${err.message}` }
    }
  },
}
