import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  PermissionsBitField,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder,
} from 'discord.js'
import { Database } from '../core/database.js'

export const THEME_COLOR = '#8B5CF6'
export const GAME_COLORS = {
  Valorant: '#FA4454',
  'FC 26': '#27AE60',
  Fortnite: '#F59E0B',
  Roblox: '#6366F1',
}

/**
 * ============ LFG POR JOGO ============
 * Campo -> label do formulário por jogo.
 * Roblox é extensível: o jogo específico é texto livre num campo "jogo do Roblox".
 */
export const LFG_CONFIG = {
  Valorant: {
    emoji: '🎯',
    color: GAME_COLORS.Valorant,
    prefixChannel: '🔎・procurar-jogadores-valorant',
    lobbyCode: true,
    playersIndex: 3,
    lobbyCodeIndex: 4,
    fields: ['Rank (ex: Diamante, Radiante...)', 'Região (PT/BR/EU)', 'Modo (Competitivo/Ranked/Unrated)', 'Nº de jogadores que procuras', 'Código da sala / party'],
  },
  'FC 26': {
    emoji: '⚽',
    color: GAME_COLORS['FC 26'],
    prefixChannel: '🔎・procurar-jogadores-fc',
    playersIndex: 4,
    fields: ['Modo (Clubs/Ultimate Team/Seasons)', 'Plataforma (PC/PlayStation/Xbox)', 'Divisão/Nível (ex: D1, Elité)', 'Casual ou Competitivo', 'Nº de jogadores que procuras'],
  },
  Fortnite: {
    emoji: '🛡️',
    color: GAME_COLORS.Fortnite,
    prefixChannel: '🔎・procurar-jogadores-fortnite',
    playersIndex: 4,
    fields: ['Rank (ex: Platinum, Unreal...)', 'Modo (Battle Royale/Zero Build/Creative)', 'Plataforma (PC/PlayStation/Xbox)', 'Região (PT/BR/EU)', 'Nº de jogadores que procuras'],
  },
  Roblox: {
    emoji: '🧱',
    color: GAME_COLORS.Roblox,
    prefixChannel: '🔎・procurar-jogadores-roblox',
    playersIndex: 4,
    fields: ['Nome do jogo Roblox (ex: Blox Fruits)', 'Plataforma (PC/Mobile/Xbox)', 'Objetivo (farm, boss, quests...)', 'Microfone (Sim/Não)', 'Nº de jogadores que procuras'],
  },
}

export function buildLfgModal(game, interaction) {
  const config = LFG_CONFIG[game]
  if (!config) return null

  const modal = new ModalBuilder()
    .setCustomId(`lfg_modal_${game.replace(/[^a-z0-9]/gi, '').toLowerCase()}`)
    .setTitle(`${config.emoji} ${game} · Encontrar equipa`)

  config.fields.slice(0, 5).forEach((label, index) => {
    modal.addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder()
          .setCustomId(`lfg_field_${index}`)
          .setLabel(label.split(' (')[0].slice(0, 45))
          .setPlaceholder(label.match(/\(([^)]+)\)/)?.[1]?.slice(0, 100) || 'Escreve aqui')
          .setStyle(TextInputStyle.Short)
          .setRequired(true)
          .setMaxLength(120)
      )
    )
  })

  return modal
}

// Guarda a mensagem de LFG por host (para depois colocar o código da sala)
const lfgTargets = new Map() // hostId -> { guildId, channelId, messageId, lobbyCode }

export function getLfgTarget(hostId) {
  return lfgTargets.get(hostId) || null
}

export function clearLfgTarget(hostId) {
  lfgTargets.delete(hostId)
}

export function handleLfgCodeButton(interaction) {
  const hostId = interaction.customId.replace('lfg_code_', '')
  if (interaction.user.id !== hostId) {
    return interaction.reply({ content: 'Apenas o organizador do LFG pode introduzir o código da sala.', ephemeral: true })
  }
  return interaction.showModal(
    new ModalBuilder()
      .setCustomId(`lfg_code_modal_${hostId}`)
      .setTitle('🎮 Código da Sala (Valorant)')
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('lfg_code_value')
            .setLabel('Código da sala (custom game)')
            .setStyle(TextInputStyle.Short)
            .setRequired(true)
            .setMaxLength(12)
            .setPlaceholder('ex: 12345')
        )
      )
  )
}

function updateEmbedWithLobbyCode(embedData, code) {
  const oldLine = /(\*\*Código da sala:\*\* `[^`]*`\n?)/i.exec(embedData.description)
  const line = `**Código da sala:** \`${code}\``
  if (oldLine) {
    embedData.description = embedData.description.replace(oldLine[0], `${line}\n`)
  } else {
    embedData.description = `${embedData.description}\n${line}`
  }
}

export async function handleLfgCodeModalSubmit(interaction) {
  const hostId = interaction.customId.replace('lfg_code_modal_', '')
  if (interaction.user.id !== hostId) {
    return interaction.reply({ content: 'Apenas o organizador pode fazer isto.', ephemeral: true })
  }
  const code = (interaction.fields.getTextInputValue('lfg_code_value') || '').trim()
  if (!code) return interaction.reply({ content: 'Indica um código de sala válido.', ephemeral: true })

  const target = lfgTargets.get(hostId)
  if (!target) {
    return interaction.reply({ content: 'Não encontrei a mensagem do teu LFG (poderá ter sido reiniciado o bot). Reabre o LFG e coloca o código de novo.', ephemeral: true })
  }

  try {
    const channel = interaction.guild.channels.cache.get(target.channelId)
    const message = channel ? await channel.messages.fetch(target.messageId).catch(() => null) : null
    if (!message) {
      clearLfgTarget(hostId)
      return interaction.reply({ content: 'Não encontrei a mensagem do LFG. Cria um novo LFG.', ephemeral: true })
    }
    const embed = message.embeds[0]?.data
    if (embed) {
      updateEmbedWithLobbyCode(embed, code)
      const row = message.components[0]
      const newRow = new ActionRowBuilder()
      for (const comp of row.components) {
        const b = ButtonBuilder.from(comp)
        if (comp.customId === `lfg_code_${hostId}`) {
          b.setLabel('✅ Código adicionado').setDisabled(true)
        }
        newRow.addComponents(b)
      }
      await message.edit({ embeds: [embed], components: [newRow] })
    }
    return interaction.reply({ content: `✅ Código da sala \`${code}\` adicionado ao teu LFG. Boa sorte! 🎯`, ephemeral: true })
  } catch (err) {
    console.error('[LFG] Falha ao adicionar código da sala:', err.message)
    return interaction.reply({ content: `Não consegui atualizar o LFG: ${err.message}`, ephemeral: true })
  }
}

export async function handleLfgModalSubmit(interaction) {
  const game = Object.keys(LFG_CONFIG).find(
    (g) => g.replace(/[^a-z0-9]/gi, '').toLowerCase() === interaction.customId.replace('lfg_modal_', '')
  )
  const config = LFG_CONFIG[game]
  if (!config) return interaction.reply({ content: 'Jogo não reconhecido.', ephemeral: true })

  const values = config.fields.slice(0, 5).map((_, i) => (interaction.fields.getTextInputValue(`lfg_field_${i}`) || '').trim())
  const players = config.playersIndex == null ? '1' : values[config.playersIndex]
  const initialLobbyCode = config.lobbyCodeIndex != null ? values[config.lobbyCodeIndex] : null

  const embed = new EmbedBuilder()
    .setColor(config.color)
    .setTitle(`${config.emoji} Procura de Equipa — ${game}`)
    .setDescription(
      `**Organizador:** ${interaction.user}\n` +
        config.fields.map((label, i) => `**${label.split(' (')[0]}:** \`${values[i] || '—'}\``).join('\n')
    )
    .setFooter({ text: 'Clica em "Entrar na Equipa" para te juntares à call/party!' })
    .setTimestamp()

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`lfg_join_${interaction.user.id}_${players || 1}`).setLabel('Entrar na Equipa').setEmoji('🎮').setStyle(ButtonStyle.Success)
  )
  if (config.lobbyCode) {
    row.addComponents(
      new ButtonBuilder().setCustomId(`lfg_code_${interaction.user.id}`).setLabel(initialLobbyCode ? 'Alterar código' : 'Código da Sala').setEmoji('🔢').setStyle(ButtonStyle.Primary)
    )
  }
  row.addComponents(
    new ButtonBuilder().setCustomId(`lfg_close_${interaction.user.id}`).setLabel('Fechar / Cheia').setEmoji('🔒').setStyle(ButtonStyle.Secondary)
  )

  // Canal de destino: canal dedicado do jogo, senão o canal atual.
  const target =
    interaction.guild.channels.cache.find(
      (c) => c.isTextBased() && c.name.includes(config.prefixChannel)
    ) || interaction.channel

  const message = await target.send({ embeds: [embed], components: [row] })
  if (config.lobbyCode) {
    lfgTargets.set(interaction.user.id, { guildId: interaction.guild.id, channelId: target.id, messageId: message.id, lobbyCode: true })
  }
  return interaction.reply({
    content: `✅ O teu LFG de **${game}** foi publicado em ${target}!`,
    ephemeral: true,
  })
}

/**
 * ============ STAFF (categoria privada + permissões por cargo) ============
 * Cria/repõe a categoria 👑 STAFF e acede a cada canal com permissões
 * diferenciadas por nível (Owner > Admin > Head Mod > Moderator > Support).
 */
export const STAFF_CATEGORY = '👑·STAFF'
export const STAFF_CHANNELS = [
  { name: '💬・staff-chat', type: 'text', perms: 'all', topic: 'Conversa interna da equipa de staff.' },
  { name: '📋・staff-info', type: 'text', perms: 'info', topic: 'Informações e procedimentos da staff.' },
  { name: '🚨・reports', type: 'text', perms: 'mod', topic: 'Denúncias e reportes a tratar pela staff.' },
  { name: '🎫・ticket-logs', type: 'text', perms: 'info', topic: 'Transcrições e logs de atendimentos.' },
  { name: '📜・mod-logs', type: 'text', perms: 'info', topic: 'Registo de ações de moderação.' },
  { name: '📊・server-stats', type: 'text', perms: 'info', topic: 'Estatísticas automáticas do servidor.' },
]

function staffRoleTiers(guild) {
  const tiers = { owner: [], admin: [], head: [], mod: [], support: [] }
  for (const role of guild.roles.cache.values()) {
    const n = role.name.toLowerCase()
    if (/fundador|owner|dono do servidor|rei|ceo/.test(n)) tiers.owner.push(role)
    else if (/admin|administrador/.test(n)) tiers.admin.push(role)
    else if (/head mod|moderador chefe|mod chefe|senior mod|chefe/.test(n)) tiers.head.push(role)
    else if (/moderador|mod|staff/.test(n) && !/support/.test(n)) tiers.mod.push(role)
    else if (/support|suporte|helper|ajudante/.test(n)) tiers.support.push(role)
  }
  return tiers
}

export async function setupStaffCategory(guild) {
  const created = { category: null, channels: [], skipped: [] }

  let category = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && c.name.toLowerCase().includes('staff')
  )
  if (!category) {
    category = await guild.channels.create({ name: STAFF_CATEGORY, type: ChannelType.GuildCategory })
    created.category = category.name
  }

  const tiers = staffRoleTiers(guild)
  const rolesByPerm = {
    all: [...tiers.owner, ...tiers.admin],
    mod: [...tiers.head],
    info: [...tiers.head, ...tiers.mod, ...tiers.support],
  }

  const denyEveryone = { ViewChannel: false }
  const allowRead = [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.ReadMessageHistory]
  const allowMod = [...allowRead, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.ManageMessages]
  const allowAll = [
    PermissionsBitField.Flags.ViewChannel,
    PermissionsBitField.Flags.ManageChannels,
    PermissionsBitField.Flags.ManageMessages,
    PermissionsBitField.Flags.SendMessages,
    PermissionsBitField.Flags.EmbedLinks,
    PermissionsBitField.Flags.ReadMessageHistory,
  ]

  for (const spec of STAFF_CHANNELS) {
    const baseName = spec.name.split('・').pop()?.split('-')[0] || spec.name
    let channel = guild.channels.cache.find(
      (c) => c.parentId === category.id && c.isTextBased() && c.name.toLowerCase().includes(baseName.toLowerCase())
    )
    const permissionOverwrites = [{ id: guild.roles.everyone.id, deny: denyEveryone }]
    const pool = rolesByPerm[spec.perms] || rolesByPerm.info
    const uniqueRoles = [...new Map(pool.map((r) => [r.id, r])).values()]
    for (const role of uniqueRoles) {
      permissionOverwrites.push({ id: role.id, allow: spec.perms === 'all' ? allowAll : spec.perms === 'mod' ? allowMod : allowRead })
    }

    if (!channel) {
      channel = await guild.channels.create({
        name: spec.name,
        type: ChannelType.GuildText,
        parent: category.id,
        topic: spec.topic,
        permissionOverwrites,
      })
      created.channels.push(channel.name)
    } else {
      await channel.permissionOverwrites.set(permissionOverwrites).catch(() => {})
      created.skipped.push(channel.name)
    }
  }

  return { ...created, roles: { owner: tiers.owner.length, admin: tiers.admin.length, head: tiers.head.length, mod: tiers.mod.length, support: tiers.support.length } }
}

export function buildStaffSetupEmbed(result, guild) {
  return new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: `${guild.name}  /  ADMINISTRAÇÃO`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle('Espaço da equipa preparado.')
    .setDescription(`A categoria privada **${result.category ?? STAFF_CATEGORY}** está pronta. Só a equipa com os cargos autorizados consegue vê-la.`)
    .addFields(
      { name: 'CANAIS NOVOS', value: String(result.channels.length), inline: true },
      { name: 'CANAIS REVISTOS', value: String(result.skipped.length), inline: true },
      { name: 'OWNER / ADMIN', value: String(result.roles.admin + result.roles.owner), inline: true },
      { name: 'HEAD MOD', value: String(result.roles.head), inline: true },
      { name: 'MOD / STAFF', value: String(result.roles.mod), inline: true },
      { name: 'SUPORTE', value: String(result.roles.support), inline: true },
    )
    .setFooter({ text: 'XPK  •  Gestão privada da equipa' })
    .setTimestamp()
}

/**
 * ============ EVENTOS & TORNEIOS ============
 * Publica um anúncio de evento/torneio num canal da categoria 🏆 EVENTOS
 * com botão de inscrição e contagem de participantes.
 */
export function buildEventoPayload(guild, { game, name, description, dateText, prize, slots }) {
  const color = GAME_COLORS[game] || THEME_COLOR
  const embed = new EmbedBuilder()
    .setColor(color)
    .setAuthor({ name: `${guild.name}  /  EVENTO DA COMUNIDADE`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle(`${game}  ·  ${name}`.slice(0, 256))
    .setDescription(description || 'Consulta os detalhes e garante o teu lugar no evento.')
    .addFields(
      { name: 'DATA', value: dateText || 'A anunciar', inline: true },
      { name: 'PRÉMIO', value: prize || 'Por anunciar', inline: true },
      { name: 'VAGAS', value: `${slots || 'Sem limite'}`, inline: true }
    )
    .setFooter({ text: 'XPK  •  Inscrições abertas no botão abaixo' })
    .setTimestamp()

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`evento_join_${name.replace(/[^a-z0-9]/gi, '').slice(0, 12).toLowerCase()}_${slots || 0}`).setLabel('Participar / Inscrição').setEmoji('✅').setStyle(ButtonStyle.Success)
  )

  return { embeds: [embed], components: [row] }
}

export async function buildEventChannel(guild, game) {
  const category = guild.channels.cache.find(
    (c) => c.type === ChannelType.GuildCategory && c.name.toUpperCase().includes('EVENTO')
  )
  if (!category) return null
  const existing = guild.channels.cache.find(
    (c) => c.isTextBased() && c.parentId === category.id && c.name.includes(game.toLowerCase())
  )
  if (existing) return existing
  return guild.channels.create({
    name: `🏆・torneio-${game.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
    type: ChannelType.GuildText,
    parent: category.id,
    topic: `Anúncios e inscrições de torneios de ${game}.`,
  })
}

/**
 * ============ CONTENT CREATORS ============
 * Publica a divulgação controlada no canal 🎬・content-creators com ping
 * ao cargo específico (YouTube/Twitch/TikTok/Kick).
 */
export async function sendContentCreatorPost(guild, { platform, title, description, channelQuery }) {
  const target =
    (channelQuery && guild.channels.cache.find((c) => c.id === channelQuery.replace(/[<#>]/g, ''))) ||
    guild.channels.cache.find((c) => c.isTextBased() && c.name.includes('content-creators'))
  if (!target) return { success: false, message: 'Canal 🎬・content-creators não encontrado. Cria-o primeiro.' }

  const role = guild.roles.cache.find(
    (r) => r.name.toLowerCase().includes(platform?.toLowerCase()) || r.name.toLowerCase().includes('content creators')
  )
  const platformEmoji = { YouTube: '🎥', Twitch: '📺', TikTok: '🎵', Kick: '👊' }
  const mention = role ? `${role}` : ''

  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: `${guild.name}  /  CREATOR SPOTLIGHT`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle(`${platformEmoji[platform] || '🎬'}  ${title || `Novo conteúdo de ${platform || 'criador'}`}`.slice(0, 256))
    .setDescription(description || 'Um novo conteúdo da comunidade está disponível.')
    .setFooter({ text: 'XPK  •  Conteúdo aprovado pela equipa' })
    .setTimestamp()

  await target.send({ content: mention, embeds: [embed] })
  return { success: true, message: `Divulgação publicada em ${target}${role ? ` com ping a ${role.name}.` : '.'}` }
}

/**
 * ============ PARCERIAS (via ticket, com aprovação da staff) ============
 * Regista o pedido de parceria (ex.: ticket de parceria fechado) e requer
 * aprovação explícita da staff antes de qualquer divulgação.
 */
export async function createPartnership(guild, requesterId, { notes = null }) {
  const id = `par_${Date.now().toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`
  let ticketChannel = guild.channels.cache.find((c) => c.isTextBased() && c.name.startsWith('ticket-parceria'))
  Database.createPartnership({ id, guildId: guild.id, requesterId, channelId: (ticketChannel && ticketChannel.id) || null, notes })
  return id
}

export function buildPartnershipApprovalEmbed(partnership, guild) {
  return new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: `${guild.name}  /  REVISÃO DE PARCERIAS`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle('Novo pedido de colaboração.')
    .setDescription(
      'Revê a proposta e escolhe se a parceria pode avançar.'
    )
    .addFields(
      { name: 'REQUERENTE', value: `<@${partnership.requester_id}>`, inline: true },
      { name: 'ESTADO', value: partnership.status === 'pending' ? '🟡 À espera de revisão' : '✅ Aprovado', inline: true },
      { name: 'NOTAS', value: partnership.notes || 'Sem notas adicionais.', inline: false },
    )
    .setFooter({ text: 'XPK  •  Só divulgar após aprovação da equipa' })
    .setTimestamp()
}

export async function handlePartnershipApproval(interaction, approve) {
  const id = interaction.customId.replace('par_approve_', '').replace('par_reject_', '')
  const partnership = Database.getPartnership(id)
  if (!partnership) return interaction.reply({ content: 'Pedido de parceria não encontrado ou já resolvido.', ephemeral: true })
  if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
    return interaction.reply({ content: '❌ Apenas a staff com permissão de gerir o servidor pode aprovar parcerias.', ephemeral: true })
  }
  Database.reviewPartnership(id, approve ? 'approved' : 'rejected', interaction.user.id)
  return interaction.reply({
    content: approve
      ? `✅ Parceria **#${id}** aprovada. Podes agora divulgar no canal 🎬・content-creators.`
      : `❌ Parceria **#${id}** rejeitada.`,
    ephemeral: true,
  })
}
