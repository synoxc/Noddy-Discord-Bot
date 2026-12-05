import crypto from 'node:crypto'
import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from 'discord.js'
import { Database } from '../core/database.js'

const OPTION_EMOJIS = ['1️⃣', '2️⃣', '3️⃣', '4️⃣']

function progressBar(count, total) {
  const filled = total ? Math.round((count / total) * 10) : 0
  return `${'▰'.repeat(filled)}${'▱'.repeat(10 - filled)}`
}

export function buildCommunityPollPayload(poll) {
  const results = Database.getCommunityPollResults(poll.id, poll.options.length)
  const description = poll.options.map((option, index) => {
    const count = results.counts[index]
    const percentage = results.total ? Math.round((count / results.total) * 100) : 0
    return `${OPTION_EMOJIS[index]} **${option}**\n${progressBar(count, results.total)} ${percentage}% · ${count} voto(s)`
  }).join('\n\n')
  const title = poll.kind === 'suggestion' ? '💡 Sugestão da comunidade' : '📊 Enquete da comunidade'
  const row = new ActionRowBuilder().addComponents(...poll.options.map((option, index) => new ButtonBuilder()
    .setCustomId(`community_poll:${poll.id}:${index}`)
    .setLabel(option.slice(0, 70))
    .setEmoji(OPTION_EMOJIS[index])
    .setStyle(index === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary)))
  return {
    embeds: [new EmbedBuilder()
      .setColor(poll.kind === 'suggestion' ? '#FFD43B' : '#1685FF')
      .setTitle(title)
      .setDescription(`## ${poll.question}\n\n${description}`)
      .addFields({ name: 'PARTICIPAÇÃO', value: `${results.total} pessoa(s)`, inline: true }, { name: 'CRIADO POR', value: `<@${poll.creator_id}>`, inline: true })
      .setFooter({ text: 'Podes mudar o teu voto enquanto a votação estiver aberta.' })
      .setTimestamp(poll.created_at)],
    components: [row],
  }
}

export function createCommunityPoll({ guildId, creatorId, question, options, kind = 'poll' }) {
  const cleanQuestion = String(question || '').trim().slice(0, 240)
  const cleanOptions = options.map((option) => String(option || '').trim()).filter(Boolean).slice(0, 4)
  if (!cleanQuestion || cleanOptions.length < 2) throw new Error('A votação precisa de uma pergunta e pelo menos duas opções.')
  const poll = Database.createCommunityPoll({
    id: crypto.randomUUID().replaceAll('-', '').slice(0, 18),
    guildId,
    creatorId,
    question: cleanQuestion,
    options: cleanOptions,
    kind,
  })
  return buildCommunityPollPayload(poll)
}

export function isCommunityPollVote(interaction) {
  return interaction?.isButton?.() && interaction.customId?.startsWith('community_poll:')
}

export async function handleCommunityPollVote(interaction) {
  const [, pollId, rawChoice] = interaction.customId.split(':')
  const poll = Database.getCommunityPoll(pollId)
  const choice = Number(rawChoice)
  if (!poll || poll.guild_id !== interaction.guild.id || poll.closed_at) {
    return interaction.reply({ content: 'Esta votação já não está disponível.', ephemeral: true })
  }
  if (!Number.isInteger(choice) || choice < 0 || choice >= poll.options.length) {
    return interaction.reply({ content: 'Essa opção não existe.', ephemeral: true })
  }
  Database.voteCommunityPoll(poll.id, interaction.user.id, choice)
  return interaction.update(buildCommunityPollPayload(poll))
}
