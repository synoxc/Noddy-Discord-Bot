import { ChannelType, EmbedBuilder } from 'discord.js'

const COLOR = '#1685FF'
const channelTypeLabels = {
  [ChannelType.GuildText]: 'Texto',
  [ChannelType.GuildVoice]: 'Voz',
  [ChannelType.GuildCategory]: 'Categoria',
  [ChannelType.GuildAnnouncement]: 'Anúncios',
  [ChannelType.GuildStageVoice]: 'Palco',
  [ChannelType.GuildForum]: 'Fórum',
  [ChannelType.GuildMedia]: 'Multimédia',
}

function baseEmbed(interaction, title, description = null) {
  const embed = new EmbedBuilder()
    .setColor(COLOR)
    .setAuthor({ name: `NODDY  /  ${interaction.guild.name}`, iconURL: interaction.guild.iconURL({ size: 128 }) || undefined })
    .setTitle(title)
    .setTimestamp()
  if (description) embed.setDescription(description)
  return embed
}

function formatDate(value) {
  if (!value) return 'Desconhecida'
  return `<t:${Math.floor(new Date(value).getTime() / 1000)}:F> · <t:${Math.floor(new Date(value).getTime() / 1000)}:R>`
}

export async function handleUtilityCommand(interaction, route) {
  if (route === 'utility-server') {
    const guild = interaction.guild
    const text = guild.channels.cache.filter((channel) => channel.type === ChannelType.GuildText).size
    const voice = guild.channels.cache.filter((channel) => channel.isVoiceBased?.()).size
    return interaction.reply({
      embeds: [baseEmbed(interaction, `Servidor · ${guild.name}`)
        .setThumbnail(guild.iconURL({ size: 256 }) || null)
        .addFields(
          { name: 'MEMBROS', value: String(guild.memberCount), inline: true },
          { name: 'CANAIS', value: `${text} texto · ${voice} voz`, inline: true },
          { name: 'CARGOS', value: String(Math.max(0, guild.roles.cache.size - 1)), inline: true },
          { name: 'BOOSTS', value: `${guild.premiumSubscriptionCount || 0} · nível ${guild.premiumTier || 0}`, inline: true },
          { name: 'CRIADO', value: formatDate(guild.createdAt), inline: false },
          { name: 'ID', value: `\`${guild.id}\``, inline: false },
        )],
      ephemeral: true,
    })
  }

  if (route === 'utility-member') {
    const user = interaction.options.getUser('membro') || interaction.user
    const member = await interaction.guild.members.fetch(user.id).catch(() => null)
    const roles = member?.roles.cache.filter((role) => role.id !== interaction.guild.id).sort((a, b) => b.position - a.position).first(8) || []
    return interaction.reply({ embeds: [baseEmbed(interaction, `Membro · ${user.globalName || user.username}`)
      .setThumbnail(user.displayAvatarURL({ size: 256 }))
      .addFields(
        { name: 'CONTA CRIADA', value: formatDate(user.createdAt), inline: false },
        { name: 'ENTROU NO SERVIDOR', value: formatDate(member?.joinedAt), inline: false },
        { name: 'CARGOS', value: roles.length ? roles.map((role) => role.toString()).join(' ') : 'Sem cargos adicionais', inline: false },
        { name: 'ID', value: `\`${user.id}\``, inline: false },
      )], ephemeral: true })
  }

  if (route === 'utility-avatar') {
    const user = interaction.options.getUser('membro') || interaction.user
    const avatar = user.displayAvatarURL({ size: 1024, extension: 'png' })
    return interaction.reply({ embeds: [baseEmbed(interaction, `Avatar · ${user.globalName || user.username}`, `[Abrir imagem original](${avatar})`).setImage(avatar)], ephemeral: true })
  }

  if (route === 'utility-channel') {
    const channel = interaction.options.getChannel('canal') || interaction.channel
    return interaction.reply({ embeds: [baseEmbed(interaction, `Canal · #${channel.name}`)
      .addFields(
        { name: 'TIPO', value: channelTypeLabels[channel.type] || `Tipo ${channel.type}`, inline: true },
        { name: 'CATEGORIA', value: channel.parent?.name || 'Sem categoria', inline: true },
        { name: 'CRIADO', value: formatDate(channel.createdAt), inline: false },
        { name: 'TÓPICO', value: channel.topic || 'Sem tópico', inline: false },
        { name: 'ID', value: `\`${channel.id}\``, inline: false },
      )], ephemeral: true })
  }

  if (route === 'utility-role') {
    const role = interaction.options.getRole('cargo', true)
    return interaction.reply({ embeds: [baseEmbed(interaction, `Cargo · ${role.name}`)
      .setColor(role.color || COLOR)
      .addFields(
        { name: 'MEMBROS', value: String(role.members.size), inline: true },
        { name: 'POSIÇÃO', value: String(role.position), inline: true },
        { name: 'MENÇÃO', value: role.mentionable ? 'Permitida' : 'Bloqueada', inline: true },
        { name: 'COR', value: role.hexColor, inline: true },
        { name: 'GERIDO POR INTEGRAÇÃO', value: role.managed ? 'Sim' : 'Não', inline: true },
        { name: 'ID', value: `\`${role.id}\``, inline: false },
      )], ephemeral: true })
  }

  if (route === 'utility-permissions') {
    const user = interaction.options.getUser('membro') || interaction.user
    const member = await interaction.guild.members.fetch(user.id).catch(() => null)
    if (!member) return interaction.reply({ content: 'Não encontrei esse membro neste servidor.', ephemeral: true })
    const permissions = member.permissions.toArray().map((permission) => permission.replaceAll(/([a-z])([A-Z])/g, '$1 $2')).sort()
    return interaction.reply({ embeds: [baseEmbed(interaction, `Permissões · ${user.globalName || user.username}`, permissions.length ? permissions.map((item) => `• ${item}`).join('\n').slice(0, 3900) : 'Sem permissões adicionais.')], ephemeral: true })
  }

  if (route === 'utility-choose') {
    const source = interaction.options.getString('opcoes', true)
    const options = source.split(/[|,]/).map((item) => item.trim()).filter(Boolean).slice(0, 50)
    if (options.length < 2) return interaction.reply({ content: 'Escreve pelo menos duas opções separadas por `|` ou vírgulas.', ephemeral: true })
    const chosen = options[Math.floor(Math.random() * options.length)]
    return interaction.reply({ embeds: [baseEmbed(interaction, 'Escolha do Noddy', `Entre **${options.length} opções**, escolhi:\n\n# ${chosen}`)], ephemeral: true })
  }

  if (route === 'utility-dice') {
    const sides = interaction.options.getInteger('lados') || 6
    const quantity = interaction.options.getInteger('quantidade') || 1
    const results = Array.from({ length: quantity }, () => Math.floor(Math.random() * sides) + 1)
    return interaction.reply({ embeds: [baseEmbed(interaction, `Dados · ${quantity}d${sides}`, `Resultados: **${results.join(' · ')}**\n\nTotal: **${results.reduce((sum, value) => sum + value, 0)}**`)], ephemeral: true })
  }

  if (route === 'utility-timestamp') {
    const input = interaction.options.getString('data', true).trim()
    const timestamp = Date.parse(input.replace(' ', 'T'))
    if (!Number.isFinite(timestamp)) return interaction.reply({ content: 'Não reconheci essa data. Usa, por exemplo, `2026-12-24 20:30`.', ephemeral: true })
    const seconds = Math.floor(timestamp / 1000)
    return interaction.reply({ embeds: [baseEmbed(interaction, 'Timestamp do Discord', `Completo: <t:${seconds}:F>\nRelativo: <t:${seconds}:R>\n\nCopia: \`<t:${seconds}:F>\``)], ephemeral: true })
  }

  if (route === 'utility-ping') {
    const roundTrip = Date.now() - interaction.createdTimestamp
    return interaction.reply({ embeds: [baseEmbed(interaction, 'Estado do Noddy')
      .addFields({ name: 'DISCORD', value: `${Math.max(0, interaction.client.ws.ping)} ms`, inline: true }, { name: 'RESPOSTA', value: `${roundTrip} ms`, inline: true }, { name: 'ESTADO', value: 'Online', inline: true })], ephemeral: true })
  }
  return interaction.reply({ content: 'Esta utilidade ainda não está disponível.', ephemeral: true })
}
