import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
} from 'discord.js'

const BRAND_COLOR = '#5865F2'

function formatChannel(channel) {
  return channel ? `<#${channel.id}>` : 'o canal onde abriste este comando'
}

/**
 * A command hub is a small, contextual control centre shown before an action.
 * It deliberately shows the affected guild/channel and impact before asking for
 * the final details, rather than treating a slash command as an opaque action.
 */
export function buildGiveawayHub({ guild, targetChannel, activeCount = 0 }) {
  const embed = new EmbedBuilder()
    .setColor(BRAND_COLOR)
    .setAuthor({ name: `${guild.name}  /  COMMUNITY HUB`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle('Giveaways · centro de controlo')
    .setDescription(
      'Cria e acompanha sorteios sem perderes o contexto do servidor. Antes de publicar, vais escolher o prémio, duração, vencedores e regra opcional.'
    )
    .addFields(
      { name: 'ONDE VAI ACONTECER', value: formatChannel(targetChannel), inline: true },
      { name: 'SORTEIOS ATIVOS', value: String(activeCount), inline: true },
      { name: 'O QUE VAI ACONTECER', value: 'Publicar um cartão com temporizador e botão de participação. O resultado é anunciado automaticamente no mesmo canal.', inline: false },
    )
    .setFooter({ text: 'Nada será publicado até confirmares os dados.' })
    .setTimestamp()

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('hub_giveaway_create').setLabel('Criar sorteio').setEmoji('🎉').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId('hub_giveaway_list').setLabel('Ver sorteios ativos').setEmoji('📋').setStyle(ButtonStyle.Secondary),
  )

  return { embeds: [embed], components: [row], ephemeral: true }
}

function giveawayNavigationRow({ backOnly = false } = {}) {
  const buttons = []
  if (!backOnly) {
    buttons.push(new ButtonBuilder().setCustomId('hub_giveaway_create').setLabel('Criar sorteio').setEmoji('🎉').setStyle(ButtonStyle.Primary))
  }
  buttons.push(new ButtonBuilder().setCustomId('hub_giveaway_home').setLabel('Voltar ao centro').setEmoji('↩️').setStyle(ButtonStyle.Secondary))
  return new ActionRowBuilder().addComponents(buttons)
}

export function buildGiveawayListHub({ guild, items = [] }) {
  const description = items.length
    ? items.slice(0, 10).map((giveaway, index) => `**${index + 1}. ${giveaway.prize}**\nTermina <t:${Math.floor(giveaway.ends_at / 1000)}:R> · ID \`${giveaway.id}\``).join('\n\n')
    : 'Não há giveaways ativos neste servidor. Podes criar o primeiro sem sair deste painel.'
  const embed = new EmbedBuilder()
    .setColor(BRAND_COLOR)
    .setAuthor({ name: `${guild.name}  /  COMMUNITY HUB`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle('Giveaways ativos')
    .setDescription(description)
    .addFields({ name: 'TOTAL', value: String(items.length), inline: true }, { name: 'ESTADO', value: items.length ? 'A decorrer' : 'Sem sorteios', inline: true })
    .setFooter({ text: 'Esta vista usa a mesma mensagem do centro de controlo.' })
    .setTimestamp()
  return { embeds: [embed], components: [giveawayNavigationRow()], ephemeral: true }
}

export function buildGiveawayStatusHub({ guild, title, description, success = false }) {
  const embed = new EmbedBuilder()
    .setColor(success ? '#10B981' : '#EF4444')
    .setAuthor({ name: `${guild.name}  /  COMMUNITY HUB`, iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: success ? 'O centro pode ser reutilizado para criar outro sorteio.' : 'Revê os dados e tenta novamente.' })
    .setTimestamp()
  return { embeds: [embed], components: [giveawayNavigationRow({ backOnly: true })], ephemeral: true }
}

export function buildGiveawayModal() {
  const modal = new ModalBuilder().setCustomId('hub_giveaway_create_modal').setTitle('Novo giveaway')
  const prize = new TextInputBuilder()
    .setCustomId('prize')
    .setLabel('Prémio')
    .setPlaceholder('Ex.: Nitro Discord — 1 mês')
    .setStyle(TextInputStyle.Short)
    .setMaxLength(300)
    .setRequired(true)
  const duration = new TextInputBuilder()
    .setCustomId('duration')
    .setLabel('Duração')
    .setPlaceholder('1h, 6h, 12h, 1d, 2d, 3d ou 7d')
    .setStyle(TextInputStyle.Short)
    .setMaxLength(3)
    .setRequired(true)
  const winners = new TextInputBuilder()
    .setCustomId('winners')
    .setLabel('Número de vencedores')
    .setPlaceholder('1')
    .setValue('1')
    .setStyle(TextInputStyle.Short)
    .setMaxLength(2)
    .setRequired(true)
  const requirement = new TextInputBuilder()
    .setCustomId('requirement')
    .setLabel('Regra de participação (opcional)')
    .setPlaceholder('Ex.: nível 10 ou cargo Membro')
    .setStyle(TextInputStyle.Paragraph)
    .setMaxLength(300)
    .setRequired(false)

  return modal.addComponents(
    new ActionRowBuilder().addComponents(prize),
    new ActionRowBuilder().addComponents(duration),
    new ActionRowBuilder().addComponents(winners),
    new ActionRowBuilder().addComponents(requirement),
  )
}
