import {
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  StringSelectMenuBuilder,
  ChannelType,
  PermissionsBitField,
  AttachmentBuilder,
} from 'discord.js'
import { Database } from '../core/database.js'
import { incrementAndCheck as incrementAchievements } from './achievements-service.js'

export const THEME_COLOR = '#8B5CF6'

export const TICKET_CATEGORIES = {
  suporte: {
    key: 'suporte',
    label: 'Suporte Geral',
    description: 'Dúvidas sobre o servidor, cargos ou suporte técnico',
    emoji: '🆘',
  },
  report: {
    key: 'report',
    label: 'Reportar Membro',
    description: 'Denúncias de toxicidade, trapaças/cheats ou quebra de regras',
    emoji: '🚨',
  },
  parcerias: {
    key: 'parcerias',
    label: 'Parcerias',
    description: 'Propostas de organizações, criadores ou eventos',
    emoji: '🤝',
  },
  staff: {
    key: 'staff',
    label: 'Staff & Recrutamento',
    description: 'Assuntos confidenciais com a administração',
    emoji: '🛡️',
  },
  outros: {
    key: 'outros',
    label: 'Outros Assuntos',
    description: 'Qualquer outro assunto que não se enquadre acima',
    emoji: '❓',
  },
}

/**
 * Constrói o painel público para o canal #abrir-ticket com Menu de Seleção
 */
export function buildTicketPanelPayload(guild = null) {
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: `${guild?.name || 'XPK'}  /  CENTRO DE APOIO`, iconURL: guild?.iconURL({ size: 128 }) || undefined })
    .setTitle('Estamos aqui para ajudar.')
    .setDescription(
      'Abre uma conversa privada com a equipa. Escolhe a categoria que melhor descreve o que precisas.'
    )
    .addFields(
      { name: '🆘  SUPORTE GERAL', value: 'Dúvidas, cargos ou problemas técnicos.', inline: true },
      { name: '🚨  DENÚNCIA', value: 'Reporta uma infração em privado.', inline: true },
      { name: '🤝  PARCERIAS', value: 'Criadores, organizações e eventos.', inline: true },
      { name: '🛡️  STAFF', value: 'Recrutamento ou assunto confidencial.', inline: true },
      { name: '💡  SUGESTÕES', value: 'Ideias para melhorar a comunidade.', inline: true }
    )
    .setFooter({ text: 'XPK  •  O teu pedido fica visível apenas para ti e para a equipa' })

  const select = new StringSelectMenuBuilder()
    .setCustomId('ticket_create_select')
    .setPlaceholder('📂 Escolhe a categoria do teu ticket...')
    .addOptions(
      Object.values(TICKET_CATEGORIES).map((cat) => ({
        label: cat.label,
        value: cat.key,
        description: cat.description.slice(0, 95),
        emoji: cat.emoji,
      }))
    )

  const row = new ActionRowBuilder().addComponents(select)

  return { embeds: [embed], components: [row] }
}

/**
 * Constrói o painel público com 4 botões coloridos (estilo Reaver, Screenshot 1)
 * Para o canal #abrir-ticket — layout: 4 botões lado a lado numa linha
 */
export function buildTicketButtonsPanelPayload(guildOrName) {
  const guild = typeof guildOrName === 'object' ? guildOrName : null
  const serverName = guild?.name || guildOrName || 'Servidor'
  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: `${serverName}  /  CENTRAL DE SUPORTE`, iconURL: typeof guild?.iconURL === 'function' ? guild.iconURL({ size: 128 }) : undefined })
    .setTitle('Central de Suporte — Como podemos ajudar?')
    .setDescription(
      'Abre um atendimento privado. Escolhe o botão que corresponde ao teu pedido e a equipa continua contigo por lá.'
    )
    .addFields(
      { name: '🆘  AJUDA', value: 'Dúvidas, cargos e verificação.', inline: true },
      { name: '🚨  SEGURANÇA', value: 'Denúncias e infrações.', inline: true },
      { name: '🤝  COLABORAR', value: 'Parcerias e sugestões.', inline: true }
    )
    .setFooter({ text: `${serverName}  •  Privado entre ti e a equipa` })
    .setTimestamp()

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_btn_suporte')
      .setLabel('Suporte Geral')
      .setEmoji('🆘')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('ticket_btn_denuncia')
      .setLabel('Denúncia')
      .setEmoji('🚨')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('ticket_btn_parceria')
      .setLabel('Parceria')
      .setEmoji('🤝')
      .setStyle(ButtonStyle.Success),
    new ButtonBuilder()
      .setCustomId('ticket_btn_sugestao')
      .setLabel('Sugestão')
      .setEmoji('💡')
      .setStyle(ButtonStyle.Secondary),
  )

  return { embeds: [embed], components: [row] }
}

/**
 * Handler de clique num dos 4 botões de ticket
 * Reutiliza o mesmo fluxo do select menu mapeando o customId para a categoria
 */
export async function handleTicketCreateButton(interaction) {
  const map = {
    ticket_btn_suporte: 'suporte',
    ticket_btn_denuncia: 'report',
    ticket_btn_parceria: 'parcerias',
    ticket_btn_sugestao: 'outros',
  }
  const categoryKey = map[interaction.customId] || 'suporte'
  // Emulate select interaction values for handleTicketCreateSelect
  interaction.values = [categoryKey]
  return handleTicketCreateSelect(interaction)
}



/**
 * Criação do canal privado do ticket após seleção no menu
 */
export async function handleTicketCreateSelect(interaction) {
  const categoryKey = interaction.values[0]
  const cat = TICKET_CATEGORIES[categoryKey] || TICKET_CATEGORIES.suporte
  const guild = interaction.guild
  const user = interaction.user

  // Impedir que o mesmo utilizador crie múltiplos tickets abertos em excesso
  const existingTicketChannel = guild.channels.cache.find(
    (c) => c.isTextBased() && c.name.startsWith(`ticket-`) && c.name.endsWith(`-${user.username.toLowerCase().replace(/[^a-z0-9]/g, '')}`)
  )

  if (existingTicketChannel) {
    return interaction.reply({
      content: `⚠️ Já tens um ticket ativo aberto em ${existingTicketChannel}. Por favor, encerra o ticket anterior antes de abrir outro.`,
      ephemeral: true,
    })
  }

  const settings = Database.getGuildSettings(guild.id) || {}
  let categoryChannel = settings.ticket_category_id ? guild.channels.cache.get(settings.ticket_category_id) : null
  if (!categoryChannel) {
    categoryChannel = guild.channels.cache.find(
      (c) => c.type === ChannelType.GuildCategory && (c.name.includes('SUPORTE') || c.name.includes('TICKET'))
    )
  }

  // Permissões mínimas sem Administrator:
  // @everyone sem ver
  // Autor com ver, enviar e anexar
  // Cargos de staff com ver e responder
  const permissionOverwrites = [
    {
      id: guild.roles.everyone.id,
      deny: [PermissionsBitField.Flags.ViewChannel],
    },
    {
      id: user.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.EmbedLinks,
        PermissionsBitField.Flags.ReadMessageHistory,
      ],
    },
    {
      id: guild.members.me.id,
      allow: [
        PermissionsBitField.Flags.ViewChannel,
        PermissionsBitField.Flags.SendMessages,
        PermissionsBitField.Flags.AttachFiles,
        PermissionsBitField.Flags.EmbedLinks,
        PermissionsBitField.Flags.ManageChannels,
        PermissionsBitField.Flags.ManageMessages,
        PermissionsBitField.Flags.ReadMessageHistory,
      ],
    },
  ]

  // Adicionar cargos de moderação/staff às permissões se existirem
  const staffRoleKeywords = ['moderador', 'administrador', 'suporte', 'staff', 'admin', 'fundador']
  for (const role of guild.roles.cache.values()) {
    const rName = role.name.toLowerCase()
    if (staffRoleKeywords.some((k) => rName.includes(k))) {
      permissionOverwrites.push({
        id: role.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.AttachFiles,
          PermissionsBitField.Flags.EmbedLinks,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.ManageMessages,
        ],
      })
    }
  }

  const cleanUsername = user.username.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15) || 'user'
  const ticketChannelName = `ticket-${cat.key}-${cleanUsername}`

  const ticketChannel = await guild.channels.create({
    name: ticketChannelName,
    type: ChannelType.GuildText,
    parent: categoryChannel ? categoryChannel.id : undefined,
    topic: `Ticket de ${user.tag} (${user.id}) | Categoria: ${cat.label}`,
    permissionOverwrites,
  })

  // Mensagem de acolhimento no ticket
  const welcomeEmbed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'XPK  /  ATENDIMENTO PRIVADO' })
    .setTitle(`${cat.emoji} Estamos contigo.`)
    .setDescription(
      `Olá ${user}. O teu pedido de **${cat.label}** está aberto. Explica o que aconteceu e anexa imagens ou provas, se forem úteis.\n\nA equipa responde aqui assim que estiver disponível.`
    )
    .addFields(
      { name: 'TITULAR', value: `${user}`, inline: true },
      { name: 'PEDIDO', value: cat.label, inline: true },
      { name: 'ESTADO', value: '🟡 À espera da equipa', inline: true }
    )
    .setThumbnail(user.displayAvatarURL({ size: 128 }))
    .setFooter({ text: 'XPK  •  Usa os botões abaixo quando precisares' })
    .setTimestamp()

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_claim')
      .setLabel('Assumir Ticket')
      .setEmoji('✋')
      .setStyle(ButtonStyle.Primary),
    new ButtonBuilder()
      .setCustomId('ticket_close_request')
      .setLabel('Fechar Ticket')
      .setEmoji('🔒')
      .setStyle(ButtonStyle.Danger)
  )

  await ticketChannel.send({
    content: `${user}`,
    allowedMentions: { users: [user.id], roles: [], parse: [] },
    embeds: [welcomeEmbed],
    components: [actionRow],
  })

  // Registar na Base de Dados
  Database.createTicket({
    channelId: ticketChannel.id,
    guildId: guild.id,
    openerId: user.id,
    kind: cat.label,
  })

  // Parcerias: registar pedido para aprovação da staff (Parte 5/5)
  if (categoryKey === 'parcerias') {
    const partnershipId = `par_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
    Database.createPartnership({
      id: partnershipId,
      guildId: guild.id,
      requesterId: user.id,
      channelId: ticketChannel.id,
      notes: null,
    })
    const partnershipNote = new EmbedBuilder()
      .setColor(THEME_COLOR)
      .setTitle('🤝 Pedido de Parceria registado')
      .setDescription(
        `Este pedido ficou registado como **\`${partnershipId}\`** e **aguarda aprovação da staff**.\n\n` +
        `Assim que os membros da equipa aprovarem no \`/parcerias-rever\`, a tua divulgação pode seguir para o canal 🎬・content-creators.\n\n` +
        `⚠️ Sem aprovação, toda a divulgação é considerada **spam**.`
      )
      .setTimestamp()
    await ticketChannel.send({ embeds: [partnershipNote] })
  }

  // Achievements
  incrementAchievements({
    guild,
    userId: user.id,
    triggerType: 'tickets_opened',
    reason: 'Ticket de Suporte aberto',
  }).catch(() => {})

  return interaction.reply({
    content: `✅ O teu ticket de **${cat.label}** foi criado com sucesso em: ${ticketChannel}!`,
    ephemeral: true,
  })
}

/**
 * Reivindicar / Assumir Ticket por um elemento da Staff
 */
export async function handleTicketClaim(interaction) {
  if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
    return interaction.reply({
      content: '❌ Apenas membros autorizados da Staff podem assumir atendimentos.',
      ephemeral: true,
    })
  }

  const channel = interaction.channel
  Database.claimTicket(channel.id, interaction.user.id)

  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'ATENDIMENTO ATUALIZADO' })
    .setDescription(`✋ ${interaction.user} está a acompanhar este pedido.`)
    .setTimestamp()

  await interaction.reply({ embeds: [embed] })
}

/**
 * Pedido de fecho de ticket (Apresenta confirmação dupla)
 */
export async function handleTicketCloseRequest(interaction) {
  const confirmRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('ticket_close_confirm')
      .setLabel('Confirmar Fecho')
      .setEmoji('🔴')
      .setStyle(ButtonStyle.Danger),
    new ButtonBuilder()
      .setCustomId('ticket_close_cancel')
      .setLabel('Cancelar')
      .setEmoji('⚪')
      .setStyle(ButtonStyle.Secondary)
  )

  const embed = new EmbedBuilder()
    .setColor(THEME_COLOR)
    .setAuthor({ name: 'XPK  /  CONFIRMAÇÃO' })
    .setTitle('Queres encerrar este pedido?')
    .setDescription(
      'Ao confirmar, a conversa será arquivada e enviada para o canal privado de registos da equipa. Esta ação não pode ser desfeita.'
    )
    .setFooter({ text: 'Escolhe uma opção abaixo' })

  await interaction.reply({
    embeds: [embed],
    components: [confirmRow],
    ephemeral: false,
  })
}

/**
 * Cancelamento do fecho do ticket
 */
export async function handleTicketCloseCancel(interaction) {
  await interaction.message.delete().catch(() => {})
  await interaction.reply({
    content: '✅ Encerramento cancelado. O ticket continua ativo.',
    ephemeral: true,
  })
}

/**
 * Confirmação do fecho: gera transcript, envia logs e apaga o canal
 */
export async function handleTicketCloseConfirm(interaction) {
  const channel = interaction.channel
  const guild = interaction.guild
  const closer = interaction.user

  await interaction.update({
    content: '⏳ A arquivar mensagens e a gerar transcript...',
    embeds: [],
    components: [],
  })

  try {
    const ticketRecord = Database.getTicket(channel.id) || {
      opener_id: closer.id,
      kind: 'Suporte',
      claimed_by: null,
      created_at: Date.now() - 60_000,
    }

    // 1. Recolher histórico de mensagens para o transcript
    const fetchedMessages = await channel.messages.fetch({ limit: 100 }).catch(() => null)
    const messagesArray = fetchedMessages ? [...fetchedMessages.values()].reverse() : []

    // 2. Gerar conteúdo do transcript em texto estruturado
    let transcriptText = `========================================================================\n`
    transcriptText += `TRANSCRIPT DE ATENDIMENTO — XPK GAMING COMMUNITY\n`
    transcriptText += `Canal: #${channel.name} (${channel.id})\n`
    transcriptText += `Categoria: ${ticketRecord.kind}\n`
    transcriptText += `Aberto por: <@${ticketRecord.opener_id}> (${ticketRecord.opener_id})\n`
    transcriptText += `Atendido por: ${ticketRecord.claimed_by ? `<@${ticketRecord.claimed_by}>` : 'Não assumido'}\n`
    transcriptText += `Fechado por: ${closer.tag} (${closer.id})\n`
    transcriptText += `Data de Abertura: ${new Date(ticketRecord.created_at).toLocaleString('pt-PT')}\n`
    transcriptText += `Data de Fecho: ${new Date().toLocaleString('pt-PT')}\n`
    transcriptText += `Total de Mensagens: ${messagesArray.length}\n`
    transcriptText += `========================================================================\n\n`

    for (const msg of messagesArray) {
      const time = new Date(msg.createdTimestamp).toLocaleString('pt-PT')
      const authorTag = msg.author.tag
      const content = msg.cleanContent || (msg.attachments.size ? '[Ficheiro em Anexo]' : '[Sem conteúdo de texto]')
      transcriptText += `[${time}] ${authorTag}: ${content}\n`
      if (msg.attachments.size) {
        msg.attachments.forEach((att) => {
          transcriptText += `   -> Anexo: ${att.url}\n`
        })
      }
    }

    const transcriptBuffer = Buffer.from(transcriptText, 'utf-8')
    const transcriptAttachment = new AttachmentBuilder(transcriptBuffer, {
      name: `transcript-${channel.name}-${Date.now()}.txt`,
    })

    // 3. Procurar canal de logs de tickets / staff
    const settings = Database.getGuildSettings(guild.id) || {}
    let logChannel = settings.ticket_logs_channel_id ? guild.channels.cache.get(settings.ticket_logs_channel_id) : null
    if (!logChannel) {
      logChannel = guild.channels.cache.find(
        (c) => c.isTextBased() && (c.name.includes('ticket-logs') || c.name.includes('staff-logs') || c.name.includes('mod-log'))
      )
    }

    // 4. Enviar log com transcript em anexo para a Staff
    if (logChannel && logChannel.isTextBased()) {
      const durationMin = Math.round((Date.now() - ticketRecord.created_at) / 60_000)

      const logEmbed = new EmbedBuilder()
        .setColor('#6D28D9')
        .setTitle('📑 Ticket Encerrado & Arquivado')
        .setDescription(`O ticket **#${channel.name}** foi finalizado com sucesso.`)
        .addFields(
          { name: '👤 Titular', value: `<@${ticketRecord.opener_id}>`, inline: true },
          { name: '📂 Categoria', value: `\`${ticketRecord.kind}\``, inline: true },
          { name: '⏱️ Duração', value: `\`${durationMin} min\``, inline: true },
          { name: '✋ Assumido Por', value: ticketRecord.claimed_by ? `<@${ticketRecord.claimed_by}>` : '`—`', inline: true },
          { name: '🔒 Fechado Por', value: `${closer}`, inline: true },
          { name: '💬 Mensagens', value: `\`${messagesArray.length}\``, inline: true }
        )
        .setFooter({ text: 'XPK Ticket Logs • Ficheiro de transcript anexado abaixo' })
        .setTimestamp()

      await logChannel.send({
        embeds: [logEmbed],
        files: [transcriptAttachment],
      }).catch((err) => console.error('[Ticket Service] Erro ao enviar log:', err.message))
    }

    // 5. Atualizar estado na BD
    Database.closeTicket(channel.id)

    // 6. Aviso no canal antes de apagar
    await channel.send('🔒 **Ticket encerrado com sucesso.** Este canal será apagado em 5 segundos...')
    setTimeout(() => {
      channel.delete('Ticket encerrado com transcript guardado').catch(() => {})
    }, 5000)
  } catch (err) {
    console.error('[Ticket Service] Erro ao encerrar ticket:', err)
    channel.send(`⚠️ Erro ao arquivar ticket: ${err.message}. O canal será apagado mesmo assim.`)
    setTimeout(() => {
      channel.delete().catch(() => {})
    }, 6000)
  }
}
