import { ChannelType, EmbedBuilder, PermissionsBitField } from 'discord.js'

const GUIDE_CHANNEL_NAME = '🤖・guia-do-nodi'

function buildGuideEmbed(guild) {
  return new EmbedBuilder()
    .setColor('#2563EB')
    .setAuthor({ name: 'NODI  /  GUIA PRIVADO', iconURL: guild.iconURL({ size: 128 }) || undefined })
    .setTitle('O teu servidor, numa só central.')
    .setDescription('Olá, equipa! Eu sou o **Noddy**. Este canal é privado para administradores e foi criado uma única vez para tornar a configuração simples e segura.')
    .addFields(
      { name: '01 · COMEÇAR', value: '`/configurar cargos` para cargos automáticos\n`/suporte publicar-painel` para tickets\n`/configurar atualizar-paineis` para atualizar painéis', inline: false },
      { name: '02 · COMUNIDADE', value: '`/comunidade sorteio` abre o hub de giveaways\n`/comunidade criar-evento` cria eventos\n`/comunidade equipa` ajuda membros a encontrar equipa', inline: false },
      { name: '03 · SEGURANÇA', value: '`/moderar` para ferramentas de staff\n`/servidor desenhar` para planear uma estrutura com preview\n`/assistente` para falar com a IA', inline: false },
      { name: 'DICA', value: 'Os comandos mais importantes abrem um hub antes de alterarem o servidor. Revê sempre o impacto e confirma quando estiveres pronto.', inline: false },
    )
    .setFooter({ text: 'Noddy · Este guia não volta a ser criado se o bot sair e entrar novamente.' })
    .setTimestamp()
}

/** Creates the private setup guide only for a guild that has never been onboarded. */
export async function ensureFirstJoinGuide(guild, database) {
  const settings = database.getGuildSettings(guild.id) || {}
  if (settings.nodi_guide_initialized_at) return { created: false, reason: 'already_initialized' }

  const existing = guild.channels.cache.find((channel) => channel.type === ChannelType.GuildText && channel.name === GUIDE_CHANNEL_NAME)
  if (existing) {
    database.saveGuildSettings(guild.id, { nodi_guide_channel_id: existing.id, nodi_guide_initialized_at: Date.now() })
    return { created: false, reason: 'existing_channel', channel: existing }
  }

  const botMember = guild.members.me
  const channel = await guild.channels.create({
    name: GUIDE_CHANNEL_NAME,
    type: ChannelType.GuildText,
    topic: 'Guia privado de configuração do Noddy para administradores.',
    permissionOverwrites: [
      { id: guild.roles.everyone.id, deny: [PermissionsBitField.Flags.ViewChannel] },
      ...(botMember ? [{ id: botMember.id, allow: [PermissionsBitField.Flags.ViewChannel, PermissionsBitField.Flags.SendMessages, PermissionsBitField.Flags.EmbedLinks] }] : []),
    ],
  })
  await channel.send({ embeds: [buildGuideEmbed(guild)] })
  database.saveGuildSettings(guild.id, { nodi_guide_channel_id: channel.id, nodi_guide_initialized_at: Date.now() })
  return { created: true, channel }
}
