import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from 'discord.js'
import { buildTicketButtonsPanelPayload } from './ticket-service.js'
import { Database } from '../core/database.js'

export const THEME_COLOR = '#8B5CF6'

function matchChannel(channel, patterns) {
  const name = channel.name.toLowerCase()
  return patterns.some((pattern) => name.includes(pattern))
}

export function isWelcomeChannel(channel) {
  return matchChannel(channel, ['welcome', 'boas-vindas', 'boasvindas', 'bem-vindo', 'bemvindo', 'entrada'])
}

export function isRulesChannel(channel) {
  return matchChannel(channel, ['regras', 'rules'])
}

export function isTicketChannel(channel) {
  const name = channel.name.toLowerCase()
  if (name.includes('log')) return false
  if (name.includes('staff')) return false
  if (/^ticket-[a-z0-9]+-[a-z0-9]/.test(name)) return false
  return name.includes('ticket') || name.includes('abrir-ticket') || (name.includes('suporte') && !name.includes('ajuda-staff'))
}

export function isNotificationsChannel(channel) {
  return matchChannel(channel, ['notificacoes', 'notificações', 'notifications', 'avisos'])
}

export function isGiveawaysChannel(channel) {
  return matchChannel(channel, ['giveaway', 'giveway', 'giveways', 'sorteio', 'sorteios']) && !matchChannel(channel, ['log'])
}

function findChannel(guild, pattern) {
  return guild.channels.cache.find((c) => c.isTextBased() && c.name.toLowerCase().includes(pattern))
}

export function buildWelcomePanelPayload(guild) {
  const rules = findChannel(guild, 'regras')
  const cargos = findChannel(guild, 'cargos')
  const general = findChannel(guild, 'geral')
  const lfg = findChannel(guild, 'procurar-jogadores')
  const ticket = findChannel(guild, 'ticket')
  const voice = guild.channels.cache.find((c) => c.isVoiceBased() && c.name.toLowerCase().includes('falar com a ia'))

  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'XPK  /  GUIA DE INÍCIO', iconURL: typeof guild?.iconURL === 'function' ? guild.iconURL({ size: 128 }) : undefined })
    .setTitle(`👋 BEM-VINDO À COMUNIDADE ${guild.name.toUpperCase()}!`)
    .setDescription(`Bem-vindo/a à **${guild.name}**. Escolhe um ponto de partida e entra na comunidade.`)
    .addFields(
      ...(rules ? [{ name: '01  ·  LÊ AS REGRAS', value: `${rules}`, inline: true }] : []),
      ...(cargos ? [{ name: '02  ·  PERSONALIZA O TEU PERFIL', value: `${cargos}`, inline: true }] : []),
      ...(general ? [{ name: '03  ·  CONHECE A COMUNIDADE', value: `${general}`, inline: true }] : []),
      ...(lfg ? [{ name: '04  ·  ENCONTRA A TUA EQUIPA', value: `Usa `/lfg` ou visita ${lfg}.`, inline: true }] : []),
      ...(voice ? [{ name: '05  ·  ENTRA NA CONVERSA', value: `${voice}`, inline: true }] : []),
      { name: 'PRECISAS DE UMA MÃO?', value: 'Abre um ticket com `/ticket` e a equipa ajuda-te.' }
    )
    .setFooter({ text: `${guild.name}  •  Comunidade gaming` })
    .setTimestamp()

  return { embeds: [embed] }
}

export function buildRulesPanelPayload(guild) {
  const rules = [
    ['01  ·  RESPEITO', 'Discriminação, assédio e conteúdo ofensivo não são permitidos.'],
    ['02  ·  SEM SPAM', 'Divulgação de lojas, streams e parcerias só com aprovação da equipa.'],
    ['03  ·  JOGO LIMPO', 'Cheats, hacks e a sua promoção podem levar à expulsão.'],
    ['04  ·  CANAL CERTO', 'Mantém cada conversa no canal adequado; usa `/lfg` para procurar equipa.'],
    ['05  ·  CONVIVÊNCIA', 'Evita discussões sensíveis e mantém o ambiente amigável.'],
    ['06  ·  FAIR PLAY', 'Competimos para nos divertirmos e melhorarmos juntos.'],
    ['07  ·  EQUIPA', 'Segue as indicações da moderação e administração.'],
  ]
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: `${guild.name.toUpperCase()}  /  CÓDIGO DA COMUNIDADE`, iconURL: typeof guild?.iconURL === 'function' ? guild.iconURL({ size: 128 }) : undefined })
    .setTitle('📜 REGRAS & DIRETRIZES DA COMUNIDADE')
    .setDescription('Lê estas regras antes de participar. A equipa pode aplicar avisos, timeout ou expulsão em caso de infração.')
    .addFields(rules.map(([name, value]) => ({ name, value, inline: true })))
    .addFields({ name: 'DÚVIDAS OU DENÚNCIAS?', value: 'Contacta a equipa em privado através de `/ticket`.' })
    .setFooter({ text: `${guild.name}  •  Regras da comunidade` })
    .setTimestamp()

  return { embeds: [embed] }
}

export function buildGiveawaysPanelPayload(guild) {
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'XPK  /  EVENTOS DA COMUNIDADE', iconURL: typeof guild?.iconURL === 'function' ? guild.iconURL({ size: 128 }) : undefined })
    .setTitle('🎁 SORTEIOS & GIVEAWAYS')
    .setDescription(
      `Os sorteios ativos de **${guild.name}** aparecem aqui. Entra, acompanha o prazo e fica atento ao anúncio do resultado.`
    )
    .addFields(
      { name: 'COMO PARTICIPAR', value: 'Carrega em **Participar** no sorteio ativo para registares a tua entrada.', inline: true },
      { name: 'VER ATIVOS', value: 'Usa `/comunidade sorteios` para consultar os sorteios em curso.', inline: true }
    )
    .setFooter({ text: 'XPK  •  Boa sorte e bom jogo' })
    .setTimestamp()

  return { embeds: [embed] }
}

export function buildNotificationsPanelPayload(guild) {
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'XPK  /  LIVE FEED' })
    .setTitle('🔔 NOTIFICAÇÕES DO BOT')
    .setDescription(
      'Um feed organizado com as novidades importantes da comunidade.'
    )
    .addFields(
      { name: '🏆  CONQUISTAS', value: 'Novos marcos alcançados pelos membros.', inline: true },
      { name: '📰  ATUALIZAÇÕES', value: 'Novidades de Valorant quando disponíveis.', inline: true },
      { name: '📣  AVISOS', value: 'Informação relevante sobre o servidor.', inline: true }
    )
    .setFooter({ text: `${guild.name}  •  Atualizado automaticamente` })
    .setTimestamp()

  return { embeds: [embed] }
}

/**
 * Auto-setup de canais criados pelo bot: se o canal acabado de criar for de
 * boas-vindas, regras ou tickets, o bot publica automaticamente o respetivo
 * painel/setup, sem intervenção manual.
 */
export async function autoSetupCreatedChannel(guild, channel) {
  if (!channel || !channel.isTextBased()) return { matched: false, action: null }

  let payload = null
  let action = null

  if (isTicketChannel(channel)) {
    payload = buildTicketButtonsPanelPayload(guild)
    action = 'ticket_panel'
  } else if (isWelcomeChannel(channel)) {
    payload = buildWelcomePanelPayload(guild)
    action = 'welcome_panel'
  } else if (isRulesChannel(channel)) {
    payload = buildRulesPanelPayload(guild)
    action = 'rules_panel'
  } else if (isGiveawaysChannel(channel)) {
    payload = buildGiveawaysPanelPayload(guild)
    action = 'giveaways_panel'
  } else if (isNotificationsChannel(channel)) {
    payload = buildNotificationsPanelPayload(guild)
    action = 'notifications_panel'
  }

  if (!payload) return { matched: false, action: null }

  if (Database.getChannelSetup(channel.id)) return { matched: true, action, skipped: true }

  await channel.send(payload).then(() => {
    Database.markChannelSetup(channel.id, action, guild.id)
    console.log(`[AutoSetup] ${guild.name} → ${channel.name}: ${action} publicado.`)
  }).catch((err) => console.error(`[AutoSetup] ${guild.name} → ${channel.name}:`, err.message))
  return { matched: true, action }
}

export async function autoSetupCreatedChannels(guild, createdItems) {
  const results = []
  for (const item of Array.isArray(createdItems) ? createdItems : []) {
    if (item.kind !== 'channel' || !item.id) continue
    const channel = guild.channels.cache.get(item.id)
    if (!channel) continue
    const res = await autoSetupCreatedChannel(guild, channel)
    if (res.matched) results.push({ name: channel.name, action: res.action })
  }
  return results
}

/**
 * Scan de arranque: configura automaticamente canais de welcome/regras/ticket
 * que ainda não tenham painel (criados antes do auto-setup ou quando o mesmo
 * falhou). Idempotente graças à tabela channel_setup.
 */
export async function autoSetupExistingChannels(guild) {
  const candidates = guild.channels.cache.filter((c) => c.isTextBased() && !c.isThread())
  const results = []
  for (const channel of candidates.values()) {
    const isTicket = isTicketChannel(channel)
    const isWelcome = isWelcomeChannel(channel)
    const isRules = isRulesChannel(channel)
    const isGiveaways = isGiveawaysChannel(channel)
    const isNotifications = isNotificationsChannel(channel)
    if (!isTicket && !isWelcome && !isRules && !isGiveaways && !isNotifications) continue
    if (Database.getChannelSetup(channel.id)) continue
    const res = await autoSetupCreatedChannel(guild, channel)
    if (res.matched) results.push({ name: channel.name, action: res.action })
  }
  return results
}

/** Atualiza no lugar o painel público do canal atual; publica apenas por ação explícita de Administrador. */
export async function refreshPanelInChannel(guild, channel) {
  if (!channel?.isTextBased() || channel.isThread()) return { ok: false, reason: 'Escolhe um canal de texto normal.' }

  let type
  let payload
  let matches
  if (isWelcomeChannel(channel)) {
    type = 'boas-vindas'
    payload = buildWelcomePanelPayload(guild)
    matches = (message) => /bem-vindo|bem-vinda|aventura começa|novo agente/i.test(message.embeds[0]?.title || '') || /guia de boas-vindas/i.test(message.embeds[0]?.author?.name || '')
  } else if (isRulesChannel(channel)) {
    type = 'regras'
    payload = buildRulesPanelPayload(guild)
    matches = (message) => /regras|respeito mantém/i.test(`${message.embeds[0]?.title || ''} ${message.embeds[0]?.author?.name || ''}`)
  } else if (isTicketChannel(channel)) {
    type = 'suporte'
    payload = buildTicketButtonsPanelPayload(guild)
    matches = (message) => /central de suporte|central de atendimento|como podemos ajudar|estamos aqui para ajudar/i.test(message.embeds[0]?.title || '') || /\/ suporte/i.test(message.embeds[0]?.author?.name || '')
  } else if (isGiveawaysChannel(channel)) {
    type = 'sorteios'
    payload = buildGiveawaysPanelPayload(guild)
    matches = (message) => /sorteios|prémios, partidas/i.test(message.embeds[0]?.title || '')
  } else if (isNotificationsChannel(channel)) {
    type = 'notificações'
    payload = buildNotificationsPanelPayload(guild)
    matches = (message) => /notificações do bot|o que está a acontecer/i.test(message.embeds[0]?.title || '')
  } else {
    return { ok: false, reason: 'Este canal não parece ser um canal de painel (boas-vindas, regras, tickets, sorteios ou notificações).' }
  }

  const [recent, pinned] = await Promise.all([
    channel.messages.fetch({ limit: 100 }),
    channel.messages.fetchPinned().catch(() => new Map()),
  ])
  const messages = [...new Map([...pinned.values(), ...recent.values()].map((message) => [message.id, message])).values()]
  const panel = messages.find((message) =>
    message.author.id === guild.client.user.id &&
    message.content === '' &&
    message.embeds.length > 0 &&
    matches(message)
  )

  if (panel) {
    await panel.edit({ content: '', embeds: payload.embeds, components: payload.components || [], allowedMentions: { parse: [] } })
    return { ok: true, type, action: 'updated' }
  }

  await channel.send({ ...payload, allowedMentions: { parse: [] } })
  return { ok: true, type, action: 'published' }
}

/**
 * Salas de voz (join-to-create): garante a categoria 🔊・SALAS DE VOZ com os
 * canais "➕ Criar Sala (...)" + "☕ Lounge / AFK". Sem duplicar os que já
 * existam, criando apenas o que falta.
 */
export function buildVoiceStudioPlan() {
  return [
    { name: '➕ Criar Sala (Duo)', userLimit: 2 },
    { name: '➕ Criar Sala (Trio)', userLimit: 3 },
    { name: '➕ Criar Sala (Squad / 5v5)', userLimit: 5 },
    { name: '➕ Criar Sala (Sem Limite)', userLimit: 0 },
    { name: '☕ Lounge / AFK', userLimit: 0 },
  ]
}

export async function ensureVoiceStudioChannels(guild) {
  const plan = buildVoiceStudioPlan()
  const existingCategory = guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && c.name.toUpperCase().includes('VOZ'))
  let category = existingCategory
  if (!category) {
    category = await guild.channels.create({ name: '🔊・SALAS DE VOZ', type: ChannelType.GuildCategory }).catch(() => null)
  }
  if (!category) return []
  const created = []
  const failed = []
  for (const room of plan) {
    const exists = guild.channels.cache.find(
      (c) => c.parentId === category.id && c.isVoiceBased() && c.name.toLowerCase() === room.name.toLowerCase()
    )
    if (exists) continue
    const channel = await guild.channels.create({
      name: room.name,
      type: ChannelType.GuildVoice,
      parent: category.id,
      userLimit: room.userLimit || 0,
    }).catch((err) => {
      failed.push(`${room.name}: ${err.message}`)
      return null
    })
    if (channel) created.push({ id: channel.id, name: channel.name })
  }
  if (created.length) {
    console.log(`[AutoSetup] ${guild.name} → salas de voz criadas: ${created.map((c) => c.name).join(', ')}`)
  }
  if (failed.length) {
    console.error(`[AutoSetup] ${guild.name} → falha ao criar salas de voz: ${failed.join(' | ')}`)
  }
  return created
}
