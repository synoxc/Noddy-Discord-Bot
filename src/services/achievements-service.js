import crypto from 'node:crypto'
import { EmbedBuilder, MessageFlags } from 'discord.js'
import { Database } from '../core/database.js'

export const ACHIEVEMENT_TRIGGERS = {
  xp_level: { label: 'Subir de nível (XP)', value: 'xp_level' },
  messages_total: { label: 'Mensagens enviadas', value: 'messages_total' },
  voice_seconds_total: { label: 'Tempo em voz (segundos)', value: 'voice_seconds_total' },
  gifs_sent: { label: 'GIFs enviados', value: 'gifs_sent' },
  lfg_created: { label: 'LFGs criados', value: 'lfg_created' },
  tickets_opened: { label: 'Tickets abertos', value: 'tickets_opened' },
}

export const RARITY_COLORS = {
  comum: '#9CA3AF',
  raro: '#3B82F6',
  epico: '#8B5CF6',
  lendario: '#F7B32B',
}

export const RARITY_ICONS = {
  comum: '🟤',
  raro: '🔵',
  epico: '🟣',
  lendario: '🟡',
}

export function getRarityFromValue(value) {
  if (value >= 100_000) return 'lendario'
  if (value >= 10_000) return 'epico'
  if (value >= 1_000) return 'raro'
  return 'comum'
}

// Regista/avança um valor de contexto e verifica se há conquistas a desbloquear.
export async function checkAndUnlock({ guild, userId, triggerType, value, reason = null }) {
  try {
    if (!guild || !userId || !triggerType) return []
    const current = Database.getAchievementContext(guild.id, userId, triggerType)
    if (value <= current) return []
    Database.setAchievementContext(guild.id, userId, triggerType, value)

    const achievements = Database.getAllAchievements(guild.id).filter(
      (achievement) => achievement.trigger_type === triggerType && achievement.trigger_value <= value
    )

    const unlocked = []
    for (const achievement of achievements) {
      if (Database.hasAchievement(guild.id, userId, achievement.id)) continue
      Database.unlockAchievement(guild.id, userId, achievement.id)
      unlocked.push(achievement)
      await publishAchievement(guild, userId, achievement, reason)
    }
    return unlocked
  } catch (err) {
    console.error('[Achievements] Erro a verificar conquistas:', err)
    return []
  }
}

async function publishAchievement(guild, userId, achievement, reason) {
  try {
    let member = null
    try {
      member = await guild.members.fetch(userId)
    } catch {}

    if (achievement.reward_role_id && member && !member.roles.cache.has(achievement.reward_role_id)) {
      await member.roles.add(achievement.reward_role_id, `Conquista "${achievement.name}"`).catch(() => {})
    }

    const settings = Database.getGuildSettings(guild.id)
    const channelId = settings?.achievements_channel_id
    const channel = channelId ? guild.channels.cache.get(channelId) : guild.channels.cache.find((c) => c.name?.includes('achievements') || c.name?.includes('conquistas') || c.name?.includes('notificacoes') || c.name?.includes('notificações') || c.name?.includes('notifications') || c.name?.includes('avisos'))
    if (!channel?.isTextBased()) return

    const rarityLabel = achievement.rarity.charAt(0).toUpperCase() + achievement.rarity.slice(1)
    const color = Number.parseInt((RARITY_COLORS[achievement.rarity] || '#9CA3AF').slice(1), 16)
    await channel.send({
      flags: MessageFlags.IsComponentsV2,
      components: [{
        type: 17,
        accent_color: color,
        components: [
          { type: 10, content: `-# NODDY / CONQUISTAS · ${rarityLabel.toUpperCase()}` },
          { type: 10, content: `## ${achievement.icon || RARITY_ICONS[achievement.rarity] || '🏆'} ${achievement.name}\n${achievement.description || 'Uma nova conquista foi desbloqueada.'}` },
          { type: 14, divider: true, spacing: 1 },
          { type: 10, content: `**Jogador**\n<@${userId}>\n\n**Raridade**\n${rarityLabel}${achievement.reward_role_id ? `\n\n**Recompensa**\n<@&${achievement.reward_role_id}>` : ''}` },
          { type: 10, content: `-# ${reason || 'Progresso da comunidade'} · <t:${Math.floor(Date.now() / 1000)}:R>` },
        ],
      }],
      allowedMentions: { users: [userId], roles: [] },
    }).catch(() => {})
  } catch (err) {
    console.error('[Achievements] Erro ao publicar conquista:', err)
  }
}

// Ponto de entrada por eventos de contagem simples (lfg, tickets).
export async function incrementAndCheck({ guild, userId, triggerType, amount = 1, reason = null }) {
  const current = Database.getAchievementContext(guild.id, userId, triggerType)
  return checkAndUnlock({ guild, userId, triggerType, value: current + amount, reason })
}

export function buildAchievementsCommandHelp() {
  const fields = Object.values(ACHIEVEMENT_TRIGGERS)
    .map((trigger) => `• \`${trigger.value}\` — ${trigger.label}`)
    .join('\n')
  return `Triggers disponíveis:\n${fields}`
}

// Cria uma conquista nova a partir de dados (command handler valida antes).
export function createAchievement({ guildId, name, description = null, icon = null, rarity = 'comum', triggerType, triggerValue, rewardRoleId = null }) {
  const id = `ach_${crypto.randomUUID().slice(0, 8)}`
  Database.createAchievement({ id, guildId, name, description, icon, rarity, triggerType, triggerValue, rewardRoleId })
  return Database.getAchievement(guildId, id)
}

// Conquistas automáticas por defeito (nomeadas de forma engraçada) para que o
// sistema de achievements "arranque sozinho" assim que o bot entra no servidor.
export function ensureDefaultAchievements(guildId) {
  if (Database.getAllAchievements(guildId).length > 0) return 0
  const defaults = [
    { name: 'Primeira Palavra', description: 'Enviaste a tua primeira mensagem no servidor.', icon: '💬', rarity: 'comum', triggerType: 'messages_total', triggerValue: 1 },
    { name: 'Falador Profissional', description: '25 mensagens enviadas. O chat é teu.', icon: '🗣️', rarity: 'comum', triggerType: 'messages_total', triggerValue: 25 },
    { name: 'Teclado em Chamas', description: '100 mensagens. Até o teclado aquece.', icon: '⌨️', rarity: 'raro', triggerType: 'messages_total', triggerValue: 100 },
    { name: 'Chat de Stand-Up', description: '500 mensagens. Ves-te? Estás em todo o lado.', icon: '📢', rarity: 'epico', triggerType: 'messages_total', triggerValue: 500 },
    { name: 'Estação de Rádio', description: '1.000 mensagens. Passas a vida por cá.', icon: '📻', rarity: 'lendario', triggerType: 'messages_total', triggerValue: 1000 },
    { name: 'Memer Nato', description: 'Enviaste o primeiro GIF. Cultura pura.', icon: '😂', rarity: 'comum', triggerType: 'gifs_sent', triggerValue: 1 },
    { name: 'Memezinho', description: '10 GIFs enviados. O grupo do WhatsApp chora.', icon: '😅', rarity: 'raro', triggerType: 'gifs_sent', triggerValue: 10 },
    { name: 'GIFzila', description: '50 GIFs enviados. Destruidor de conversas sérias.', icon: '🦖', rarity: 'epico', triggerType: 'gifs_sent', triggerValue: 50 },
    { name: 'Livro de GIFs', description: '100 GIFs enviados. Tens meme para tudo.', icon: '📖', rarity: 'lendario', triggerType: 'gifs_sent', triggerValue: 100 },
    { name: 'A Subir', description: 'Atingiste o nível 2.', icon: '🚀', rarity: 'comum', triggerType: 'xp_level', triggerValue: 2 },
    { name: 'Em Alta', description: 'Atingiste o nível 5.', icon: '🔥', rarity: 'raro', triggerType: 'xp_level', triggerValue: 5 },
    { name: 'Veterano da Base', description: 'Atingiste o nível 10.', icon: '🛡️', rarity: 'epico', triggerType: 'xp_level', triggerValue: 10 },
    { name: 'Lenda do Servidor', description: 'Atingiste o nível 20. O bot tira o chapéu.', icon: '👑', rarity: 'lendario', triggerType: 'xp_level', triggerValue: 20 },
    { name: 'Primeira Hora em Call', description: '1 hora em chamada de voz. Bem-vindo à crew.', icon: '🎧', rarity: 'comum', triggerType: 'voice_seconds_total', triggerValue: 3600 },
    { name: 'Maratonista de Voz', description: '5 horas em call. O teu microfone pede folga.', icon: '🎙️', rarity: 'raro', triggerType: 'voice_seconds_total', triggerValue: 18000 },
    { name: 'Viciado em Calls', description: '20 horas em call. Dormes com o Discord aberto.', icon: '🛌', rarity: 'epico', triggerType: 'voice_seconds_total', triggerValue: 72000 },
    { name: 'O Dono da Call', description: '100 horas em call. Renova o teu contrato já.', icon: '🏰', rarity: 'lendario', triggerType: 'voice_seconds_total', triggerValue: 360000 },
  ]
  let created = 0
  for (const def of defaults) {
    createAchievement({ guildId, ...def })
    created++
  }
  return created
}

export function buildAchievementsListEmbed(guild) {
  const achievements = Database.getAllAchievements(guild.id)
  const description =
    achievements.length > 0
      ? achievements
          .map((a) => {
            const trigger = ACHIEVEMENT_TRIGGERS[a.trigger_type]
            const rarityLabel = a.rarity
            return `**${RARITY_ICONS[a.rarity] || '🏅'} ${a.name}** — ${a.description || 'Sem descrição'}\n• Trigger: ${trigger?.label || a.trigger_type} (${a.trigger_value}) · Raridade: ${rarityLabel}${a.reward_role_id ? ` · Recompensa: <@&${a.reward_role_id}>` : ''}`
          })
          .join('\n\n')
      : 'Ainda não há conquistas configuradas. Usa `/achievements-create`.'

  return new EmbedBuilder()
    .setTitle('🏆 Conquistas disponíveis')
    .setDescription(description.substring(0, 4000))
    .setColor('#8B5CF6')
    .setFooter({ text: `${achievements.length} conquista(s) configuradas` })
}

export function buildUserAchievementsEmbed(guild, targetUser, unlocked) {
  const description =
    unlocked.length > 0
      ? unlocked
          .map((u) => {
            const rarityLabel = u.rarity
            return `**${RARITY_ICONS[u.rarity] || '🏅'} ${u.name}** — ${u.description || ''}\n• Desbloqueada <t:${Math.floor(u.unlocked_at / 1000)}:R>`
          })
          .join('\n\n')
      : 'Ainda não desbloqueou conquistas.'

  return new EmbedBuilder()
    .setTitle(`🏅 Conquistas de ${targetUser.username}`)
    .setThumbnail(targetUser.displayAvatarURL())
    .setDescription(description.substring(0, 4000))
    .setColor('#3B82F6')
    .setFooter({ text: `${unlocked.length} conquista(s) desbloqueada(s)` })
}

// Contagem simples de tempo em voz por sessão.
const voiceSessions = new Map()

export function trackVoiceStart(guildId, userId) {
  voiceSessions.set(`${guildId}:${userId}`, Date.now())
}

export async function trackVoiceEnd(guild, userId) {
  const key = `${guild.id}:${userId}`
  const start = voiceSessions.get(key)
  if (!start) return []
  voiceSessions.delete(key)
  const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000))
  if (seconds < 10) return []
  const current = Database.getAchievementContext(guild.id, userId, 'voice_seconds_total')
  return checkAndUnlock({ guild, userId, triggerType: 'voice_seconds_total', value: current + seconds, reason: 'Atividade em voz' })
}
