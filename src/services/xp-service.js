import { EmbedBuilder } from 'discord.js'
import { Database } from '../core/database.js'
import { checkAndUnlock as checkAchievements, incrementAndCheck as incrementAchievements } from './achievements-service.js'

// Cooldown de ganho de XP (60 segundos por membro)
const CHAT_XP_COOLDOWN_MS = 60_000
const COOLDOWN_CACHE = new Map()

// Bónus de XP (8 extra) por mensagens com GIF/animado
export const GIF_XP_BONUS = 8

// Deteta se uma mensagem contém GIF (anexo animado, embed com imagem/vídeo, ou link explícito .gif)
export function isGifMessage(message) {
  if (message.attachments?.some((a) => /\.(gif|webp|mp4)$/i.test(a.name || '') || a.contentType?.includes('image'))) return true
  if (message.embeds?.some((e) => e?.image?.url || e?.video?.url || e?.thumbnail?.url)) return true
  const content = (message.content || '').toLowerCase()
  return /\.(gif|webp)(\?|$|\s)/.test(content) || /tenor\.com|giphy\.com|c\.tenor\.com/.test(content)
}

// ————— XP por tempo em call (voz) —————
const VOICE_XP_INTERVAL_SECONDS = 60

// Ganho aleatório por minuto em call: 6-10 XP (equilibrado vs chat)
export function voiceXpPerMinute() {
  return Math.floor(Math.random() * 5) + 6
}

function findVoiceAnnounceChannel(guild, member) {
  const settings = Database.getGuildSettings(guild.id)
  if (settings?.ai_reply_channel_id) {
    const ch = guild.channels.cache.get(settings.ai_reply_channel_id)
    if (ch?.isTextBased()) return ch
  }
  const voiceName = member?.voice?.channel?.name
  if (voiceName) {
    const sibling = guild.channels.cache.find((c) => c.isTextBased() && voiceName.split(/[・·\-–—│]/)[0].trim() && c.name.includes(voiceName.split(/[・·\-–—│]/)[0].trim()))
    if (sibling) return sibling
  }
  return guild.channels.cache.find((c) => c.isTextBased() && (c.name.includes('geral') || c.name.includes('general'))) ||
    guild.channels.cache.find((c) => c.isTextBased()) || null
}

/**
 * Prémio de XP por tempo em call: chamado pelo ticker a cada 60s enquanto o
 * membro estiver num canal de voz (não afk). Acumula voice_seconds e XP.
 */
export async function processVoiceXpTick({ guild, member }) {
  if (!guild || !member || member.user.bot) return null

  const guildId = guild.id
  const userId = member.id
  const xpGained = voiceXpPerMinute()
  const beforeData = Database.getUserXp(guildId, userId)
  const oldLevel = getLevelFromTotalXp(beforeData.xp)

  const updatedData = Database.addVoiceActivity(guildId, userId, VOICE_XP_INTERVAL_SECONDS, xpGained)
  const newLevel = getLevelFromTotalXp(updatedData.xp)

  if (newLevel > oldLevel) {
    await handleVoiceLevelUp({ guild, member, newLevel, oldLevel, totalXp: updatedData.xp })
  }
  return { xpGained, totalXp: updatedData.xp, level: newLevel, voiceSeconds: updatedData.voice_seconds }
}

async function handleVoiceLevelUp({ guild, member, newLevel, oldLevel, totalXp }) {
  try {
    const channel = findVoiceAnnounceChannel(guild, member)
    if (channel) {
      await channel.send(buildLevelUpMessage(member, newLevel)).catch(() => {})
    }
    await awardLevelRoles(member, newLevel).catch(() => {})
    await checkAchievements({
      guild,
      userId: member.id,
      triggerType: 'xp_level',
      value: newLevel,
      reason: `Atingiu Nível ${newLevel} (tempo em call)`,
    }).catch(() => {})
  } catch (err) {
    console.error('[XP Service] Erro level-up por voz:', err.message)
  }
}

// Cor padrão do tema da comunidade: Roxo / Neon
export const THEME_COLOR = '#8B5CF6'

/**
 * FÓRMULA PROGRESSIVA DE NÍVEL
 * XP necessário para passar do nível L para L+1:
 * Delta(L) = 5 * L^2 + 50 * L + 100
 */
export function xpForNextLevel(level) {
  const l = Math.max(1, Math.floor(level))
  return 5 * (l * l) + 50 * l + 100
}

/**
 * Total de XP acumulado necessário para atingir o nível L
 */
export function totalXpForLevel(level) {
  const target = Math.max(1, Math.floor(level))
  let total = 0
  for (let l = 1; l < target; l++) {
    total += xpForNextLevel(l)
  }
  return total
}

/**
 * Calcula o nível com base no XP total acumulado
 */
export function getLevelFromTotalXp(totalXp) {
  const xp = Math.max(0, Number(totalXp) || 0)
  let level = 1
  let accumulated = 0

  while (true) {
    const nextDelta = xpForNextLevel(level)
    if (accumulated + nextDelta > xp) {
      break
    }
    accumulated += nextDelta
    level += 1
  }

  return level
}

/**
 * Retorna as métricas de progresso detalhadas para o nível atual
 */
export function getXpProgress(totalXp) {
  const xp = Math.max(0, Number(totalXp) || 0)
  const level = getLevelFromTotalXp(xp)
  const currentLevelBase = totalXpForLevel(level)
  const nextLevelBase = totalXpForLevel(level + 1)
  const xpInLevel = xp - currentLevelBase
  const xpNeeded = nextLevelBase - currentLevelBase
  const percent = Math.min(100, Math.max(0, Math.floor((xpInLevel / xpNeeded) * 100)))

  return {
    level,
    xp,
    currentLevelBase,
    nextLevelBase,
    xpInLevel,
    xpNeeded,
    percent,
  }
}

/**
 * Gera uma barra de progresso visual limpa e elegante, otimizada para Discord Mobile
 */
export function renderProgressBar(percent, length = 10) {
  const clamped = Math.min(100, Math.max(0, percent))
  const filledCount = Math.round((clamped / 100) * length)
  const emptyCount = Math.max(0, length - filledCount)
  const filledBar = '▰'.repeat(filledCount)
  const emptyBar = '▱'.repeat(emptyCount)
  return `${filledBar}${emptyBar} **${clamped}%**`
}

/**
 * Processa uma mensagem recebida para atribuição de XP com cooldown anti-spam
 */
export async function processMessageXp(message) {
  if (!message.guild || message.author.bot) return null

  const guildId = message.guild.id
  const userId = message.author.id
  const cacheKey = `${guildId}:${userId}`
  const now = Date.now()

  const lastTimestamp = COOLDOWN_CACHE.get(cacheKey) || 0
  if (now - lastTimestamp < CHAT_XP_COOLDOWN_MS) {
    return null
  }
  COOLDOWN_CACHE.set(cacheKey, now)

  // Ganho aleatório equilibrado entre 15 e 25 XP
  const isGif = isGifMessage(message)
  const xpGained = (Math.floor(Math.random() * 11) + 15) + (isGif ? GIF_XP_BONUS : 0)

  const beforeData = Database.getUserXp(guildId, userId)
  const oldLevel = getLevelFromTotalXp(beforeData.xp)

  const updatedData = Database.addMessageXp(guildId, userId, xpGained)
  const newLevel = getLevelFromTotalXp(updatedData.xp)

  // Conquistas por total de mensagens
  checkAchievements({
    guild: message.guild,
    userId,
    triggerType: 'messages_total',
    value: updatedData.messages,
    reason: 'Mensagens enviadas',
  }).catch(() => {})

  // Conquistas por GIFs enviados (mockamento do meme vivo da comunidade)
  if (isGif) {
    incrementAchievements({
      guild: message.guild,
      userId,
      triggerType: 'gifs_sent',
      reason: 'GIFs enviados',
    }).catch(() => {})
  }

  // Subida de nível (Level Up)
  if (newLevel > oldLevel) {
    await handleLevelUp({
      message,
      member: message.member,
      newLevel,
      oldLevel,
      totalXp: updatedData.xp,
    })
  }

  return { xpGained, totalXp: updatedData.xp, level: newLevel, gif: isGif }
}

/**
 * Notificação discreta de Level Up (estilo Lurkr — uma só linha, sem embed a poluir o chat)
 */
export function buildLevelUpMessage(memberMention, newLevel) {
  return `⬆️ ${memberMention} alcançou o nível **${newLevel}**!`
}

async function handleLevelUp({ message, member, newLevel, oldLevel, totalXp }) {
  try {
    // Mensagem ultra-discreta de uma linha, estilo Lurkr
    await message.channel.send(buildLevelUpMessage(message.author, newLevel)).catch(() => {})

    // Atribuição de cargos automáticos por nível
    if (member) {
      await awardLevelRoles(member, newLevel)
    }

    // Integração com Conquistas
    checkAchievements({
      guild: message.guild,
      userId: message.author.id,
      triggerType: 'xp_level',
      value: newLevel,
      reason: `Atingiu Nível ${newLevel}`,
    }).catch(() => {})
  } catch (err) {
    console.error('[XP Service] Erro ao processar level-up:', err.message)
  }
}

/**
 * Atribui cargos automáticos mapeados para o nível atingido
 */
export async function awardLevelRoles(member, level) {
  if (!member || !member.guild) return

  const guild = member.guild
  const configuredLevelRoles = Database.getLevelRoles(guild.id)

  // 1. Verificar papéis configurados explicitamente na BD
  if (configuredLevelRoles.length > 0) {
    for (const entry of configuredLevelRoles) {
      if (level >= entry.level) {
        const role = guild.roles.cache.get(entry.role_id)
        if (role && !member.roles.cache.has(role.id)) {
          await member.roles.add(role, `Nível ${level} alcançado`).catch(() => {})
        }
      }
    }
    return
  }

  // 2. Fallback inteligente por nomes de cargos padrão do servidor (5, 10, 20, 30, 50, 100)
  const defaultMilestones = [
    { level: 100, keywords: ['nível 100', 'nivel 100', 'level 100', 'goat'] },
    { level: 50, keywords: ['nível 50', 'nivel 50', 'level 50', 'elite'] },
    { level: 30, keywords: ['nível 30', 'nivel 30', 'level 30', 'veterano'] },
    { level: 20, keywords: ['nível 20', 'nivel 20', 'level 20', 'regular'] },
    { level: 10, keywords: ['nível 10', 'nivel 10', 'level 10'] },
    { level: 5, keywords: ['nível 5', 'nivel 5', 'level 5', 'iniciante'] },
  ]

  for (const milestone of defaultMilestones) {
    if (level >= milestone.level) {
      const foundRole = guild.roles.cache.find((r) =>
        milestone.keywords.some((k) => r.name.toLowerCase().includes(k))
      )
      if (foundRole && !member.roles.cache.has(foundRole.id)) {
        await member.roles.add(foundRole, `Nível ${level} alcançado`).catch(() => {})
      }
    }
  }
}

/**
 * Constrói o Embed visual limpo para o comando /rank
 */
export function buildRankEmbed({ guild, targetUser, member }) {
  const userData = Database.getUserXp(guild.id, targetUser.id)
  const progress = getXpProgress(userData.xp)
  const rankInfo = Database.getUserRankPosition(guild.id, targetUser.id)
  const progressBar = renderProgressBar(progress.percent, 10)

  const rankDisplay = rankInfo.rank ? `#${rankInfo.rank}` : '—'

  return new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({
      name: `Progresso de ${targetUser.username}`,
      iconURL: targetUser.displayAvatarURL({ dynamic: true }),
    })
    .setThumbnail(targetUser.displayAvatarURL({ dynamic: true, size: 256 }))
    .setDescription(
      `🏆 **Posição no Servidor:** \`${rankDisplay}\` de \`${rankInfo.total}\`\n` +
      `⭐ **Nível:** \`${progress.level}\`\n\n` +
      `**Progresso para o Nível ${progress.level + 1}:**\n` +
      `${progressBar}\n` +
      `\`${progress.xpInLevel.toLocaleString()} / ${progress.xpNeeded.toLocaleString()} XP\` ` +
      `*(Total: ${userData.xp.toLocaleString()} XP)*`
    )
    .addFields(
      {
        name: '💬 Mensagens',
        value: `\`${userData.messages.toLocaleString()}\``,
        inline: true,
      },
      {
        name: '🎙️ Tempo em Voz',
        value: `\`${Math.floor((userData.voice_seconds || 0) / 60)} min\``,
        inline: true,
      },
      {
        name: '🎯 Próximo Cargo',
        value: getNextMilestoneText(progress.level),
        inline: true,
      }
    )
    .setFooter({
      text: `${guild.name} • Sistema de Níveis XP`,
      iconURL: guild.iconURL() || undefined,
    })
    .setTimestamp()
}

function getNextMilestoneText(currentLevel) {
  const milestones = [5, 10, 20, 30, 50, 100]
  const next = milestones.find((m) => m > currentLevel)
  if (!next) return '👑 Nível Máximo'
  return `Nível ${next} *(em ${next - currentLevel} níveis)*`
}

/**
 * Constrói o Embed visual para o comando /leaderboard (Top 10)
 */
export function buildLeaderboardEmbed(guild) {
  const topUsers = Database.getLeaderboard(guild.id, 10)

  let description = ''
  if (!topUsers || topUsers.length === 0) {
    description = '*Ainda não há dados suficientes de atividade no servidor.*'
  } else {
    for (let i = 0; i < topUsers.length; i++) {
      const user = topUsers[i]
      const progress = getXpProgress(user.xp)
      const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `\`#${i + 1}\``

      description += `${medal} <@${user.user_id}>\n`
      description += `└ Nível **${progress.level}** • \`${user.xp.toLocaleString()} XP\` • \`${user.messages.toLocaleString()} msgs\`\n\n`
    }
  }

  return new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setTitle('🏆 Top 10 Membros — Classificação de XP')
    .setDescription(description.trim())
    .setFooter({
      text: `${guild.name} • Ganha XP participando no chat e chamadas de voz`,
      iconURL: guild.iconURL() || undefined,
    })
    .setTimestamp()
}
