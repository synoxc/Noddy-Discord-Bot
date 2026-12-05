import crypto from 'node:crypto'
import { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, ChannelType } from 'discord.js'
import { Database } from '../core/database.js'

export const THEME_COLOR = '#8B5CF6'

export const GIVEAWAY_CHECK_MS = 30_000

export const GIVEAWAY_DURATIONS = {
  '1h': { label: '1 hora', ms: 60 * 60 * 1000 },
  '6h': { label: '6 horas', ms: 6 * 60 * 60 * 1000 },
  '12h': { label: '12 horas', ms: 12 * 60 * 60 * 1000 },
  '1d': { label: '1 dia', ms: 24 * 60 * 60 * 1000 },
  '2d': { label: '2 dias', ms: 2 * 24 * 60 * 60 * 1000 },
  '3d': { label: '3 dias', ms: 3 * 24 * 60 * 60 * 1000 },
  '7d': { label: '7 dias', ms: 7 * 24 * 60 * 60 * 1000 },
}

export function newGiveawayId() {
  return `ga_${crypto.randomUUID().slice(0, 8)}`
}

function buildGiveawayEmbed(giveaway) {
  const ended = giveaway.ended === 1 || giveaway.ended === true
  return new EmbedBuilder()
    .setColor(ended ? '#6B7280' : THEME_COLOR)
    .setAuthor({ name: ended ? 'NODY  /  RESULTADO' : 'NODY  /  DROP DA COMUNIDADE' })
    .setTitle(ended ? `🏁 ${giveaway.prize}`.slice(0, 256) : '🎉 GIVEAWAY')
    .setDescription(
        (ended
          ? 'Este sorteio terminou. O resultado será anunciado aqui.'
          : `**Prémio:** ${giveaway.prize}\n\nEntra no sorteio com o botão abaixo. O resultado aparece aqui quando o prazo terminar.`)
    )
    .addFields(
      { name: 'VENCEDORES', value: String(giveaway.winners), inline: true },
      { name: ended ? 'ESTADO' : 'TERMINA', value: ended ? 'Encerrado' : `<t:${Math.floor(giveaway.ends_at / 1000)}:R>`, inline: true },
      ...(giveaway.requirement ? [{ name: 'REQUISITO', value: giveaway.requirement.slice(0, 1024), inline: false }] : [])
    )
    .setFooter({ text: `XPK  •  ${giveaway.id}` })
    .setTimestamp()
}

function buildGiveawayButtons(giveaway) {
  const ended = giveaway.ended === 1 || giveaway.ended === true
  const join = new ButtonBuilder()
    .setCustomId(`gway_join_${giveaway.id}`)
    .setLabel('🎟️ Participar')
    .setStyle(ButtonStyle.Success)
    .setDisabled(ended)
  const close = new ButtonBuilder()
    .setCustomId(`gway_close_${giveaway.id}`)
    .setLabel('🔒 Encerrar (Admin)')
    .setStyle(ButtonStyle.Danger)
  return new ActionRowBuilder().addComponents(join, close)
}

export function buildGiveawayPayload(giveaway) {
  return { content: '', embeds: [buildGiveawayEmbed(giveaway)], components: [buildGiveawayButtons(giveaway)] }
}

export function drawWinners(participants, count) {
  const pool = [...participants.map((p) => p.user_id)]
  const wanted = Math.min(count, pool.length)
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[pool[i], pool[j]] = [pool[j], pool[i]]
  }
  return pool.slice(0, wanted)
}

export function findGiveawaysChannel(guild) {
  const settings = Database.getGuildSettings(guild.id)
  if (settings?.giveaways_channel_id) {
    const ch = guild.channels.cache.get(settings.giveaways_channel_id)
    if (ch?.isTextBased()) return ch
  }
  return guild.channels.cache.find(
    (c) => c.isTextBased() && (c.name.includes('giveaway') || c.name.includes('giveway') || c.name.includes('giveways') || c.name.includes('sorteio'))
  ) || null
}

export async function ensureGiveawaysChannel(guild) {
  const existing = findGiveawaysChannel(guild)
  if (existing) return existing
  const created = await guild.channels.create({
    name: '🎁・giveways',
    type: ChannelType.GuildText,
    parent: guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && /COMUNIDADE|ENTRETENIMENTO|BOT/.test(c.name.toUpperCase()))?.id,
    topic: '🎁 Sorteios da comunidade. Usa /comunidade sorteio para lançar um!',
  }).catch(() => null)
  if (created) {
    Database.saveGuildSettings(guild.id, { giveaways_channel_id: created.id })
    console.log(`[Giveaway] Canal ${created.name} criado em ${guild.name}`)
  }
  return created
}

export async function startGiveaway({ guild, channel, createdBy, prize, durationKey, winners = 1, requirement = null }) {
  const duration = GIVEAWAY_DURATIONS[durationKey]
  if (!duration) throw new Error('Duração inválida.')
  const endsAt = Date.now() + duration.ms
  const message = await channel.send({ content: '', embeds: [buildGiveawayEmbed({ id: '…', prize, winners, requirement, ends_at: endsAt, ended: 0 })] })
  const id = newGiveawayId()
  const giveaway = Database.createGiveaway({
    id,
    guildId: guild.id,
    channelId: channel.id,
    messageId: message.id,
    prize,
    winners,
    requirement,
    endsAt,
    createdBy: createdBy.id || createdBy,
  })
  await message.edit(buildGiveawayPayload(giveaway)).catch(() => {})
  return giveaway
}

export async function handleGiveawayJoin(interaction, giveawayId) {
  const giveaway = Database.getGiveaway(giveawayId)
  if (!giveaway) return interaction.reply({ content: 'Este giveaway não foi encontrado.', ephemeral: true })
  if (giveaway.ended) return interaction.reply({ content: 'Este giveaway já terminou.', ephemeral: true })
  Database.addGiveawayParticipant(giveaway.id, interaction.user.id)
  const participants = Database.getGiveawayParticipants(giveaway.id)
  return interaction.reply({
    content: `✅ Inscrição registada no giveaway **${giveaway.prize}**! 🎉\nPart. a concurso: **${participants.length}** · Termina <t:${Math.floor(giveaway.ends_at / 1000)}:R>.`,
    ephemeral: true,
  })
}

export async function endGiveaway(guild, giveaway, endedBy = 'auto') {
  if (giveaway.ended) return null
  const channel = guild.channels.cache.get(giveaway.channel_id)
  const participants = Database.getGiveawayParticipants(giveaway.id)
  const winners = participants.length > 0 ? drawWinners(participants, giveaway.winners) : []
  Database.markGiveawayEnded(giveaway.id, endedBy)

  try {
    if (channel?.isTextBased()) {
      const message = channel.messages.cache.get(giveaway.message_id) || await channel.messages.fetch(giveaway.message_id).catch(() => null)
      if (message) {
        await message.edit({ embeds: [buildGiveawayEmbed({ ...giveaway, ended: 1 })], components: [] }).catch(() => {})
      }

      const resultEmbed = new EmbedBuilder()
        .setColor('#8B5CF6')
        .setAuthor({ name: 'NODY  /  RESULTADO DO SORTEIO' })
        .setTitle('O prémio já tem dono.')
        .setDescription(
          winners.length
            ? `**Prémio:** ${giveaway.prize}\n\n**🏆 Ganhador(es):**\n${winners.map((w) => `> <@${w}>`).join('\n')}`
            : `**Prémio:** ${giveaway.prize}\n\n_Sem participantes — ninguém ganhou. 🤷_`
        )
        .addFields({ name: 'PRÉMIO', value: giveaway.prize.slice(0, 1024), inline: true })
        .setFooter({ text: `XPK  •  ${giveaway.id}` })
        .setTimestamp()
      await channel.send({ content: winners.length ? `${winners.map((w) => `<@${w}>`).join(' ')}` : null, embeds: [resultEmbed] }).catch(() => {})
    }
  } catch (err) {
    console.error('[Giveaway] Erro ao encerrar:', err.message)
  }
  return winners
}

export async function checkGiveaways(client) {
  for (const giveaway of Database.listDueGiveaways()) {
    const guild = client.guilds.cache.get(giveaway.guild_id)
    if (!guild) continue
    await endGiveaway(guild, giveaway).catch((err) => console.error('[Giveaway] Ticker:', err.message))
  }
}

export function startGiveawayChecker(client) {
  console.log('[Giveaway] Verificador automático de giveaways ativo (a cada 30s).')
  return setInterval(() => {
    checkGiveaways(client).catch((err) => console.error('[Giveaway] Erro periódico:', err.message))
  }, GIVEAWAY_CHECK_MS).unref()
}
