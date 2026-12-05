import {
  Client,
  GatewayIntentBits,
  ChannelType,
  PermissionsBitField,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
} from 'discord.js'
import dotenv from 'dotenv'
import { buildTicketPanelPayload } from '../src/services/ticket-service.js'

dotenv.config()

const token = process.env.DISCORD_TOKEN
const guildId = process.env.GUILD_ID || '1027300263318519900'

if (!token || token === 'coloca_aqui_o_teu_token') {
  console.error('\x1b[31m[ERRO] Por favor, define o DISCORD_TOKEN no teu ficheiro .env antes de executar este script!\x1b[0m')
  process.exit(1)
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers],
})

// Definição dos Cargos Oficiais
const ROLES_TO_CREATE = [
  // Staff
  { name: '👑 Fundador', color: '#F59E0B', hoist: true },
  { name: '🛠️ Administrador', color: '#EF4444', hoist: true },
  { name: '🛡️ Moderador', color: '#3B82F6', hoist: true },
  { name: '🎫 Suporte', color: '#10B981', hoist: true },
  { name: '🏆 Event Host', color: '#8B5CF6', hoist: true },
  // Prestígio
  { name: '💎 XPK Booster', color: '#F472B6', hoist: true },
  { name: '🌟 VIP XPK', color: '#FBBF24', hoist: true },
  // Níveis
  { name: '⭐ Nível 100 [GOAT]', color: '#E11D48', hoist: false },
  { name: '🎖️ Nível 50 [Elite]', color: '#9333EA', hoist: false },
  { name: '🏅 Nível 25 [Veterano]', color: '#2563EB', hoist: false },
  { name: '🥉 Nível 10 [Regular]', color: '#0D9488', hoist: false },
  { name: '🥉 Nível 5 [Iniciante]', color: '#14B8A6', hoist: false },
  // Ranks de Valorant
  { name: '⭐ Radiante', color: '#F1C40F', hoist: false },
  { name: '🔴 Imortal', color: '#E74C3C', hoist: false },
  { name: '🟢 Ascendente', color: '#2ECC71', hoist: false },
  { name: '💎 Diamante', color: '#9B59B6', hoist: false },
  { name: '🩵 Platina', color: '#3AA7A3', hoist: false },
  { name: '🟡 Ouro', color: '#E5B842', hoist: false },
  { name: '⚪ Prata', color: '#B4B8BC', hoist: false },
  { name: '🥉 Bronze', color: '#A07855', hoist: false },
  { name: '🟤 Ferro', color: '#6A6F73', hoist: false },
  // Região
  { name: '🇵🇹 Portugal', color: '#2ECC71', hoist: false },
  { name: '🇧🇷 Brasil', color: '#F1C40F', hoist: false },
  { name: '🇪🇺 Europa', color: '#3498DB', hoist: false },
  // Main Roles
  { name: '💥 Duelista', color: '#E74C3C', hoist: false },
  { name: '🏹 Iniciador', color: '#3498DB', hoist: false },
  { name: '🌫️ Controlador', color: '#9B59B6', hoist: false },
  { name: '🛡️ Sentinela', color: '#2ECC71', hoist: false },
  { name: '🔄 Flex', color: '#8B5CF6', hoist: false },
  // Jogos Gerais
  { name: '🎯 Valorant', color: '#FA4454', hoist: false },
  { name: '🔥 Fortnite', color: '#F59E0B', hoist: false },
  { name: '🧱 Roblox', color: '#38BDF8', hoist: false },
  { name: '⚽ EA SPORTS FC', color: '#10B981', hoist: false },
  { name: '🎮 Outros Jogos', color: '#94A3B8', hoist: false },
  // Plataformas
  { name: '🖥️ PC', color: '#64748B', hoist: false },
  { name: '🎮 PlayStation', color: '#003791', hoist: false },
  { name: '🟢 Xbox', color: '#107C10', hoist: false },
  // Notificações / Pings
  { name: '📢 Anúncios', color: '#CBD5E1', hoist: false },
  { name: '🎉 Eventos', color: '#CBD5E1', hoist: false },
  { name: '📰 Valorant News', color: '#FA4454', hoist: false },
  { name: '🎁 Sorteios', color: '#CBD5E1', hoist: false },
  { name: '🔍 LFG Ping', color: '#CBD5E1', hoist: false },
]

// Definição da Estrutura de Categorias e Canais
const STRUCTURE = [
  {
    category: '📌・INFORMAÇÃO & REGRAS',
    channels: [
      { name: '📜・regras', type: ChannelType.GuildText, topic: 'Regulamento oficial da comunidade XPK Gaming' },
      { name: '📢・anúncios', type: ChannelType.GuildText, topic: 'Comunicados e novidades da administração' },
      { name: '🎁・sorteios', type: ChannelType.GuildText, topic: 'Giveaways de Skins, V-Bucks, VP, Robux e Nitro' },
      { name: '🚀・boosters', type: ChannelType.GuildText, topic: 'Reconhecimento aos apoiadores do servidor' },
      { name: '🌐・redes-sociais', type: ChannelType.GuildText, topic: 'Nossos links oficiais do TikTok, Twitch e YouTube' },
    ],
  },
  {
    category: '🎉・COMUNIDADE GERAL',
    channels: [
      { name: '💬・chat-geral', type: ChannelType.GuildText, topic: 'Conversa livre sobre tudo' },
      { name: '📷・mídia-e-fotos', type: ChannelType.GuildText, topic: 'Partilha os teus setups, fotos e histórias' },
      { name: '🤣・memes', type: ChannelType.GuildText, topic: 'O melhor humor da comunidade' },
      { name: '🤖・comandos-bots', type: ChannelType.GuildText, topic: 'Usa aqui os comandos do bot' },
      { name: '💡・sugestões', type: ChannelType.GuildText, topic: 'Ideias para melhorar a nossa comunidade' },
    ],
  },
  {
    category: '🏆・RANKINGS & ECONOMIA',
    channels: [
      { name: '📊・leaderboard', type: ChannelType.GuildText, topic: 'Top jogadores mais ativos em texto e voz' },
      { name: '🏅・recompensas', type: ChannelType.GuildText, topic: 'Vantagens e cargos desbloqueáveis por nível' },
      { name: '🎰・minijogos', type: ChannelType.GuildText, topic: 'Apostas e minijogos com pontos XPK' },
    ],
  },
  {
    category: '🔎・LOOKING FOR GROUP (LFG)',
    channels: [
      { name: '📌・como-procurar', type: ChannelType.GuildText, topic: 'Instruções e painel de criação de equipas' },
      { name: '🎯・lfg-valorant', type: ChannelType.GuildText, topic: 'Encontra duo/trio/5v5 no teu Elo em segundos' },
      { name: '🔥・lfg-fortnite', type: ChannelType.GuildText, topic: 'Procura de duos, trios e squads para BR e Ranked' },
      { name: '🧱・lfg-roblox', type: ChannelType.GuildText, topic: 'Encontra parceiros para Blox Fruits, Rivals e mais' },
      { name: '⚽・lfg-eafc', type: ChannelType.GuildText, topic: 'Recrutamento para Clubs e partidas 1v1' },
    ],
  },
  {
    category: '🎯・HUB VALORANT',
    channels: [
      { name: '💬・valorant-chat', type: ChannelType.GuildText, topic: 'Discussões de patches, agentes e meta' },
      { name: '🎬・valorant-clips', type: ChannelType.GuildText, topic: 'Clutches e jogadas absurdas' },
      { name: '🧠・táticas-e-lineups', type: ChannelType.GuildText, topic: 'Dicas de smokes, mollys e setups' },
      { name: '🏆・valorant-customs', type: ChannelType.GuildText, topic: 'Partidas personalizadas 5v5 da comunidade' },
    ],
  },
  {
    category: '🔥・HUB FORTNITE',
    channels: [
      { name: '💬・fortnite-chat', type: ChannelType.GuildText, topic: 'Conversa sobre a temporada atual e novidades' },
      { name: '🎬・fortnite-clips', type: ChannelType.GuildText, topic: 'Snipers, vitórias reais e jogadas' },
      { name: '🛠️・criativo-e-treino', type: ChannelType.GuildText, topic: 'Códigos de mapas de treino de mira e box fight' },
      { name: '🏆・customs-e-scrims', type: ChannelType.GuildText, topic: 'Salas personalizadas com código' },
    ],
  },
  {
    category: '🧱・HUB ROBLOX',
    channels: [
      { name: '💬・roblox-chat', type: ChannelType.GuildText, topic: 'Comunidade e conversas sobre Roblox' },
      { name: '🏴‍☠️・blox-fruits', type: ChannelType.GuildText, topic: 'Trocas, raids e eventos de mar' },
      { name: '🎯・rivals-e-pvp', type: ChannelType.GuildText, topic: 'Jogos competitivos de tiro e combate' },
      { name: '🎬・roblox-clips', type: ChannelType.GuildText, topic: 'Vídeos e momentos hilariantes' },
    ],
  },
  {
    category: '⚽・HUB EA SPORTS FC',
    channels: [
      { name: '💬・fc-chat', type: ChannelType.GuildText, topic: 'Ultimate Team, táticas e jogabilidade' },
      { name: '🛡️・pro-clubs', type: ChannelType.GuildText, topic: 'Clube oficial XPK e procura de posições' },
      { name: '🎮・amistosos', type: ChannelType.GuildText, topic: 'Desafia outros membros para 1v1' },
      { name: '🎬・golaços-e-packs', type: ChannelType.GuildText, topic: 'Golos inacreditáveis e tiragens de pacotes' },
    ],
  },
  {
    category: '🔊・VOZ DINÂMICA',
    channels: [
      { name: '➕ Criar Sala (Duo)', type: ChannelType.GuildVoice },
      { name: '➕ Criar Sala (Trio)', type: ChannelType.GuildVoice },
      { name: '➕ Criar Sala (Squad / 5v5)', type: ChannelType.GuildVoice },
      { name: '➕ Criar Sala (Sem Limite)', type: ChannelType.GuildVoice },
      { name: '☕ Lounge / AFK', type: ChannelType.GuildVoice },
    ],
  },
  {
    category: '🎫・CENTRAL DE SUPORTE',
    channels: [
      { name: '📩・abrir-ticket', type: ChannelType.GuildText, topic: 'Clica no botão para abrir um atendimento privado com a Staff' },
      { name: '📜・ticket-logs', type: ChannelType.GuildText, topic: 'Histórico confidencial de atendimentos' },
    ],
  },
  {
    category: '🛡️・ADMINISTRAÇÃO & TRACEX',
    channels: [
      { name: '🔒・staff-chat', type: ChannelType.GuildText, topic: 'Discussão privada da equipa' },
      { name: '🚨・alertas-mod', type: ChannelType.GuildText, topic: 'Avisos de infrações e moderação automática' },
      { name: '📋・auditorias-tracex', type: ChannelType.GuildText, topic: 'Relatórios forenses automáticos enviados pelo TraceX' },
      { name: '📁・Reunião Staff', type: ChannelType.GuildVoice },
    ],
  },
]

client.once('ready', async () => {
  console.log(`\x1b[32m[XPK BUILDER] Ligado como ${client.user.tag}!\x1b[0m`)
  console.log(`\x1b[34m[XPK BUILDER] A obter servidor ID: ${guildId}...\x1b[0m`)

  const allGuilds = await client.guilds.fetch()
  console.log(`\x1b[33m[XPK BUILDER] Servidores onde o bot está presente (${allGuilds.size}):\x1b[0m`)
  allGuilds.forEach((g) => console.log(`  • ID: ${g.id} | Nome: ${g.name}`))

  let guild = null
  try {
    guild = await client.guilds.fetch(guildId)
  } catch (e) {
    console.warn(`Aviso ao tentar fetch direto de ${guildId}: ${e.message}`)
  }

  if (!guild && allGuilds.size > 0) {
    const firstGuild = allGuilds.first()
    console.log(`\x1b[35m[INFO] A usar o primeiro servidor encontrado: ${firstGuild.name} (${firstGuild.id})\x1b[0m`)
    guild = await firstGuild.fetch()
  }

  if (!guild) {
    console.error(`\x1b[31m[ERRO] O bot não está em nenhum servidor ou não tem acesso ao ID ${guildId}!\x1b[0m`)
    process.exit(1)
  }

  console.log(`\x1b[32m[XPK BUILDER] Servidor encontrado: "${guild.name}" (${guild.memberCount} membros)!\x1b[0m`)
  console.log('----------------------------------------------------')

  // 1. Criar ou validar Cargos
  console.log('\x1b[36m[1/3] A verificar e criar cargos oficiais...\x1b[0m')
  const existingRoles = await guild.roles.fetch()
  const roleMap = new Map()

  for (const roleDef of ROLES_TO_CREATE) {
    let existing = existingRoles.find((r) => r.name.toLowerCase() === roleDef.name.toLowerCase())
    if (!existing) {
      console.log(`  + A criar cargo: ${roleDef.name}`)
      try {
        existing = await guild.roles.create({
          name: roleDef.name,
          color: roleDef.color,
          hoist: roleDef.hoist,
          reason: 'Setup inicial do ecossistema XPK Gaming',
        })
      } catch (err) {
        console.warn(`  ! Não foi possível criar cargo ${roleDef.name}: ${err.message}`)
      }
    } else {
      console.log(`  ✓ Cargo existente mantido: ${roleDef.name}`)
    }
    if (existing) roleMap.set(roleDef.name, existing)
  }

  // 2. Criar Categorias e Canais
  console.log('----------------------------------------------------')
  console.log('\x1b[36m[2/3] A estruturar Categorias e Canais...\x1b[0m')
  const existingChannels = await guild.channels.fetch()

  let ticketChannel = null
  let rulesChannel = null
  let lfgChannel = null

  for (const catDef of STRUCTURE) {
    let category = existingChannels.find(
      (c) => c && c.type === ChannelType.GuildCategory && c.name.toLowerCase() === catDef.category.toLowerCase()
    )

    if (!category) {
      console.log(`📂 A criar categoria: ${catDef.category}`)
      category = await guild.channels.create({
        name: catDef.category,
        type: ChannelType.GuildCategory,
        reason: 'Estruturação da rede XPK Gaming',
      })
    } else {
      console.log(`📂 Categoria existente: ${catDef.category}`)
    }

    // Criar canais dentro da categoria
    for (const chDef of catDef.channels) {
      const channelExists = existingChannels.find(
        (c) => c && c.name.toLowerCase() === chDef.name.toLowerCase() && c.parentId === category.id
      )

      if (!channelExists) {
        console.log(`  └─ A criar canal: ${chDef.name}`)
        try {
          const created = await guild.channels.create({
            name: chDef.name,
            type: chDef.type,
            parent: category.id,
            topic: chDef.topic,
            reason: 'Estruturação da rede XPK Gaming',
          })

          if (chDef.name === '📩・abrir-ticket') ticketChannel = created
          if (chDef.name === '📜・regras') rulesChannel = created
          if (chDef.name === '📌・como-procurar') lfgChannel = created
        } catch (err) {
          console.warn(`  ! Falha ao criar canal ${chDef.name}: ${err.message}`)
        }
      } else {
        console.log(`  └─ Canal existente: ${chDef.name}`)
        if (chDef.name === '📩・abrir-ticket') ticketChannel = channelExists
        if (chDef.name === '📜・regras') rulesChannel = channelExists
        if (chDef.name === '📌・como-procurar') lfgChannel = channelExists
      }
    }
  }

  // 3. Enviar Painéis em Embeds Oficiais se os canais estiverem vazios
  console.log('----------------------------------------------------')
  console.log('\x1b[36m[3/3] A publicar painéis interativos nos canais centrais...\x1b[0m')

  // Painel de Tickets
  if (ticketChannel && ticketChannel.isTextBased()) {
    const messages = await ticketChannel.messages.fetch({ limit: 5 }).catch(() => null)
    if (!messages || messages.size === 0) {
      const panel = buildTicketPanelPayload()
      await ticketChannel.send(panel)
      console.log('  ✓ Painel de Tickets com Menu de Seleção publicado com sucesso!')
    }
  }

  // Painel de LFG
  if (lfgChannel && lfgChannel.isTextBased()) {
    const messages = await lfgChannel.messages.fetch({ limit: 5 }).catch(() => null)
    if (!messages || messages.size === 0) {
      const lfgEmbed = new EmbedBuilder()
        .setTitle('🔎 Sistema de LFG — Encontra a Tua Equipa')
        .setDescription(
          'Chega de jogar sozinho ou cair com trolls aleatórios! Na **XPK Gaming**, encontras colegas de equipa no teu Elo em poucos segundos.\n\n' +
            '**Como Funciona:**\n' +
            '1. Usa o comando `/lfg` em qualquer canal de LFG ou clica no botão abaixo.\n' +
            '2. Seleciona o jogo (**Valorant, Fortnite, Roblox ou EA FC**).\n' +
            '3. Define o teu **Elo/Rank**, modo de jogo e se usas microfone.\n' +
            '4. A tua publicação será destacada e notificará os jogadores disponíveis!'
        )
        .setColor('#10B981')
        .setFooter({ text: 'XPK Matchmaking System • Comunidade Ativa 24/7' })

      const lfgRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('open_lfg_modal').setLabel('Criar Procura de Equipa (LFG)').setEmoji('🚀').setStyle(ButtonStyle.Success)
      )

      await lfgChannel.send({ embeds: [lfgEmbed], components: [lfgRow] })
      console.log('  ✓ Painel de LFG publicado com sucesso!')
    }
  }

  // Painel de Regras
  if (rulesChannel && rulesChannel.isTextBased()) {
    const messages = await rulesChannel.messages.fetch({ limit: 5 }).catch(() => null)
    if (!messages || messages.size === 0) {
      const rulesEmbed = new EmbedBuilder()
        .setTitle('📜 Regulamento Oficial — XPK Gaming Platform')
        .setDescription(
          'Bem-vindo à maior comunidade de gaming! Para garantir um ambiente justo, competitivo e divertido para todos os nossos **11.000+ membros**, segue as seguintes diretrizes:\n\n' +
            '**1. Respeito Mútuo**\nNão toleramos racismo, homofobia, assédio, toxicidade extrema ou ameaças.\n\n' +
            '**2. Proibido Trapaças e Cheats**\nUso de hacks, scripts, exploits, x-ray ou qualquer vantagem desleal resultará em **Banimento Permanente Imediato** e registo em auditoria.\n\n' +
            '**3. Sem Spam ou Publicidade Não Autorizada**\nNão envies convites de outros servidores de Discord ou links suspeitos por DM ou no chat geral.\n\n' +
            '**4. Uso Correto dos Canais**\nRespeita a temática de cada canal e utiliza os canais de LFG adequados para cada jogo.\n\n' +
            '**5. Decisões da Moderação**\nA equipa de Staff reserva-se o direito de aplicar avisos, timeouts ou banimentos para preservar a comunidade.'
        )
        .setColor('#F59E0B')
        .setFooter({ text: 'XPK Gaming • Ao participar no servidor aceitas estas diretrizes' })

      await rulesChannel.send({ embeds: [rulesEmbed] })
      console.log('  ✓ Painel de Regras publicado com sucesso!')
    }
  }

  console.log('====================================================')
  console.log('\x1b[32m✨ SETUP DA COMUNIDADE XPK CONCLUÍDO COM SUCESSO!\x1b[0m')
  console.log('====================================================')
  process.exit(0)
})

client.login(token).catch((err) => {
  console.error('\x1b[31m[ERRO CRÍTICO] Falha ao fazer login com o token fornecido:\x1b[0m', err.message)
  process.exit(1)
})
