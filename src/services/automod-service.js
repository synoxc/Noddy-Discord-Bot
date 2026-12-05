import { PermissionsBitField } from 'discord.js'
import { Database } from '../core/database.js'
import { ModerationMemory } from './moderation-memory.js'

const recentMessages = new Map()
const DEFAULT_BLOCKED_WORDS = ['fdp', 'caralho', 'puta', 'merda']
const INVITE_PATTERN = /(?:discord(?:app)?\.com\/invite|discord\.gg)\/[a-z0-9-]+/i
const LINK_PATTERN = /https?:\/\/[^\s<]+/i

function normalize(value = '') {
  return String(value)
    .toLocaleLowerCase('pt-PT')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function customWords(settings) {
  try {
    const parsed = JSON.parse(settings.automod_bad_words_json || '[]')
    return Array.isArray(parsed) ? parsed.map(normalize).filter(Boolean).slice(0, 200) : []
  } catch {
    return []
  }
}

function containsBlockedWord(content, settings) {
  const tokens = new Set(normalize(content).split(' ').filter(Boolean))
  const words = [...DEFAULT_BLOCKED_WORDS, ...customWords(settings)]
  return words.find((word) => tokens.has(word)) || null
}

function isCapsAbuse(content) {
  const letters = [...String(content)].filter((char) => /[a-záàâãçéêíóôõú]/i.test(char))
  if (letters.length < 12) return false
  const uppercase = letters.filter((char) => char === char.toLocaleUpperCase('pt-PT') && char !== char.toLocaleLowerCase('pt-PT')).length
  return uppercase / letters.length >= 0.75
}

function isSpam(message) {
  const key = `${message.guild.id}:${message.author.id}`
  const now = Date.now()
  const content = normalize(message.content)
  const history = (recentMessages.get(key) || []).filter((entry) => now - entry.at < 9_000)
  history.push({ at: now, content })
  recentMessages.set(key, history.slice(-8))
  const repeated = content && history.filter((entry) => entry.content === content).length >= 3
  return repeated || history.length >= 6
}

function detectViolation(message, settings) {
  const content = message.content || ''
  if (settings.automod_bad_words !== 0) {
    const word = containsBlockedWord(content, settings)
    if (word) return { type: 'language', label: 'linguagem bloqueada' }
  }
  if (settings.automod_invites && INVITE_PATTERN.test(content)) return { type: 'invite', label: 'convite do Discord não autorizado' }
  if (settings.automod_links && LINK_PATTERN.test(content)) return { type: 'link', label: 'link não autorizado' }
  if (settings.automod_caps && isCapsAbuse(content)) return { type: 'caps', label: 'uso excessivo de maiúsculas' }
  if (settings.automod_spam !== 0 && isSpam(message)) return { type: 'spam', label: 'spam ou mensagens repetidas' }
  return null
}

async function notifyMember(message, violation) {
  const text = `A tua mensagem em **${message.guild.name}** foi removida por **${violation.label}**. Se achares que foi um erro, fala com a equipa do servidor.`
  await message.author.send({ content: `🛡️ **Noddy Moderação**\n${text}` }).catch(() => null)
}

async function writeLog(message, violation, settings) {
  Database.logModeration({
    guildId: message.guild.id,
    actorId: message.client.user.id,
    action: `automod_${violation.type}`,
    targetId: message.author.id,
    reason: violation.label,
  })
  ModerationMemory.record({
    guildId: message.guild.id,
    userId: message.author.id,
    eventType: violation.type === 'language' ? 'toxicity' : 'spam',
    summary: `AutoMod removeu uma mensagem por ${violation.label}.`,
    action: 'Mensagem removida e aviso privado enviado',
    confidence: 1,
    moderatorId: message.client.user.id,
    source: `canal #${message.channel.name}`,
    facts: { via: 'automod', channelId: message.channel.id, messageId: message.id },
    reason: violation.label,
  })

  const logChannel = settings.mod_log_channel_id ? message.guild.channels.cache.get(settings.mod_log_channel_id) : null
  if (logChannel?.isTextBased()) {
    await logChannel.send({
      content: `🛡️ **AutoMod** · <@${message.author.id}> · ${violation.label}\n-# Canal: <#${message.channel.id}> · Mensagem apagada · ID: ${message.id}`,
      allowedMentions: { users: [] },
    }).catch(() => null)
  }
}

export async function moderateMessage(message) {
  if (!message?.guild || message.author?.bot || !message.content) return { moderated: false }
  const settings = Database.getGuildSettings(message.guild.id) || {}
  if (!settings.automod_enabled) return { moderated: false }
  if (message.member?.permissions?.has(PermissionsBitField.Flags.ManageMessages)) return { moderated: false, bypassed: true }

  const violation = detectViolation(message, settings)
  if (!violation) return { moderated: false }

  const deleted = await message.delete().then(() => true).catch(() => false)
  await notifyMember(message, violation)

  const timeoutSeconds = Math.max(0, Number(settings.automod_timeout_seconds) || 0)
  if (timeoutSeconds && message.member?.moderatable) {
    await message.member.timeout(timeoutSeconds * 1000, `Noddy AutoMod: ${violation.label}`).catch(() => null)
  }
  await writeLog(message, violation, settings)
  return { moderated: true, deleted, violation: violation.type }
}

export const __automodTestUtils = { normalize, containsBlockedWord, isCapsAbuse, detectViolation }
