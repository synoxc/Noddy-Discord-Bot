import 'dotenv/config'
import {
  Client,
  GatewayIntentBits,
  Partials,
  ChannelType,
  PermissionsBitField,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  REST,
  Routes,
  AttachmentBuilder,
} from 'discord.js'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { commands, operationalCommandNames, resolveCommandRoute } from './commands.js'
import { COMMAND_PERMISSION_MATRIX } from './core/command-permissions.js'
import { startTraceXWebhookListener } from './integrations/tracex-webhook.js'
import { downloadSafeHttpsBuffer } from './core/safe-fetch.js'
import { startVoiceRetentionScheduler } from './services/voice-retention-service.js'
import { startWebServer } from './web/server.js'
import { installNodiInteractionUI } from './services/interaction-ui.js'
import { warmVisualRenderer } from './services/visual-renderer.js'
import { buildNodiAppPayload, handleNodiNavigation, isNodiNavigation } from './services/nodi-app-service.js'
import { moderateMessage } from './services/automod-service.js'
import { maybeHandleAiTicketMessage } from './services/ai-ticket-service.js'
import { startCreatorAlertsChecker } from './services/creator-alerts-service.js'
import { activateServerLockdown, deactivateServerLockdown, getServerControlSnapshot } from './services/server-control-service.js'
import { createReminderPayload, listRemindersPayload, startReminderScheduler } from './services/reminder-service.js'
import { buildGiveawayHub, buildGiveawayListHub, buildGiveawayModal, buildGiveawayStatusHub } from './services/command-hub-service.js'
import { ensureFirstJoinGuide } from './services/guild-onboarding-service.js'
import { handleUtilityCommand } from './services/utility-service.js'
import { createCommunityPoll, handleCommunityPollVote, isCommunityPollVote } from './services/community-poll-service.js'
import { executeConfirmedAiAction, planAiAdministrativeAction, processAiMessage } from './ai-agent.js'
import { VoiceManager, getAudioPlayer, isAuthorizedController, isSilenceCommand } from './voice-manager.js'
import { MusicManager } from './services/music-manager.js'
import { analyzeServer } from './services/server-analysis.js'
import { accessLevel, botHasPermission, canBotManageRole, canUseStructuralCommands } from './core/permissions.js'
import { createConfirmation, takeConfirmation } from './services/confirmation-service.js'
import { DiscordActions } from './discord-actions.js'
import { Database } from './core/database.js'
import { markVoiceActivity, moveInactiveMembers } from './services/afk-service.js'
import { buildBlueprint, applyBlueprint, snapshotAndReset, buildCloneBlueprint, applyCloneBlueprint, buildCloneBlueprintFromSnapshot, captureServerStructure } from './services/blueprint-service.js'
import { autoSetupCreatedChannel, autoSetupCreatedChannels, ensureVoiceStudioChannels, refreshPanelInChannel } from './services/channel-setup-service.js'
import { buildSelfRolesPayload, handleSelfRoleSelect, handleRolesConfig, SELFPROLE_CATEGORIES } from './services/selfroles-service.js'
import {
  checkAndUnlock as checkAchievements,
  incrementAndCheck as incrementAchievements,
  trackVoiceStart,
  trackVoiceEnd,
  buildAchievementsListEmbed,
  buildUserAchievementsEmbed,
  createAchievement as createAchievementRecord,
  getRarityFromValue,
} from './services/achievements-service.js'
import { handlePatchNotesSetup, startPatchNotesChecker } from './services/patchnotes-service.js'
import {
  ensureDefaultAchievements,
} from './services/achievements-service.js'
import {
  startFreeGamesChecker,
  fetchEpicFreeGames,
  findFreeGamesChannel,
  ensureFreeGamesChannel,
  buildFreeGamesListEmbed,
} from './services/freegames-service.js'
import {
  GIVEAWAY_DURATIONS,
  buildGiveawayPayload,
  startGiveaway,
  handleGiveawayJoin,
  endGiveaway,
  checkGiveaways,
  startGiveawayChecker,
  ensureGiveawaysChannel,
  findGiveawaysChannel,
} from './services/giveaway-service.js'
import { ModerationMemory } from './services/moderation-memory.js'
import { ModerationService } from './services/moderation-service.js'
import {
  processMessageXp,
  processVoiceXpTick,
  buildRankEmbed,
  buildLeaderboardEmbed,
  awardLevelRoles,
} from './services/xp-service.js'
import {
  buildTicketPanelPayload,
  buildTicketButtonsPanelPayload,
  handleTicketCreateSelect,
  handleTicketCreateButton,
  handleTicketClaim,
  handleTicketCloseRequest,
  handleTicketCloseCancel,
  handleTicketCloseConfirm,
} from './services/ticket-service.js'
import {
  buildLfgModal,
  handleLfgModalSubmit,
  handleLfgCodeButton,
  handleLfgCodeModalSubmit,
  setupStaffCategory,
  buildStaffSetupEmbed,
  buildEventoPayload,
  buildEventChannel,
  sendContentCreatorPost,
  createPartnership,
  buildPartnershipApprovalEmbed,
  handlePartnershipApproval,
  LFG_CONFIG,
} from './services/server-systems.js'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const token = process.env.DISCORD_TOKEN
const clientId = process.env.CLIENT_ID
if (!token) {
  console.error('[Startup] Variável obrigatória DISCORD_TOKEN não definida.')
  process.exit(1)
}
const guildId = process.env.GUILD_ID
const webhookPort = process.env.WEBHOOK_PORT || 4545

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
})

// Armazenamento ativo de LFGs
const activeLfg = {}

// Lê o texto das últimas mensagens de um canal para uso como prompt integral
// (contorna o limite de 20000 chars do modal do blueprint).
async function readPlannerPrompt(channel, maxMessages = 50) {
  if (!channel?.isTextBased()) return ''
  const messages = await channel.messages.fetch({ limit: Math.min(maxMessages, 100) }).catch(() => null)
  if (!messages) return ''
  const body = [...messages.values()].reverse().map((m) => m.content).filter((c) => c && c.trim()).join('\n\n')
  return body.trim()
}

function isExplicitServerBuildRequest(prompt) {
  const normalized = String(prompt || '').toLocaleLowerCase('pt-PT').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  if (/\b(?:nao|nunca)\b.{0,24}\b(?:criar|cria|crie|montar|monta|construir|constroi)\b/.test(normalized)) return false
  return /\b(?:quero|preciso|podes|pode|faz|fazer|cria|criar|crie|monta|montar|construir|constroi)\b.{0,80}\bservidor\b/.test(normalized) ||
    /\bservidor\b.{0,60}\b(?:do zero|novo|nova estrutura)\b/.test(normalized)
}

async function configureOwnerManagedServer(guild) {
  const textChannels = [...guild.channels.cache.values()].filter((channel) => channel.isTextBased?.())
  const find = (...terms) => textChannels.find((channel) => terms.some((term) => channel.name.toLowerCase().includes(term)))
  const settings = {
    mod_log_channel_id: find('mod-log', 'moderacao-log', 'auditoria')?.id || null,
    ticket_logs_channel_id: find('ticket-log', 'transcricoes')?.id || null,
    achievements_channel_id: find('conquistas', 'achievements')?.id || null,
    giveaways_channel_id: find('giveaway', 'sorteios')?.id || null,
    free_games_channel_id: find('jogos-gratis', 'free-games')?.id || null,
    lfg_channel_id: find('lfg', 'procurar-equipa')?.id || null,
    ai_reply_channel_id: find('respostas-ia', 'assistente')?.id || null,
    automod_enabled: 1,
    automod_bad_words: 1,
    automod_spam: 1,
    automod_invites: 0,
    automod_timeout_seconds: 0,
    ai_ticket_enabled: 1,
    ai_ticket_handoff: 1,
  }
  Database.saveGuildSettings(guild.id, settings)
  ensureDefaultAchievements(guild.id)
  await ensureVoiceStudioChannels(guild).catch(() => null)
  await ensureFirstJoinGuide(guild).catch(() => null)
  return Object.values(settings).filter(Boolean).length
}

// Slash Commands
// 1. Inicialização do Bot
let startupInitializationComplete = false
client.once('clientReady', async () => {
  startReminderScheduler(client)
  startCreatorAlertsChecker(client)
  console.log(`\x1b[32m[NODDY] Bot online e autenticado como ${client.user.tag}!\x1b[0m`)
  warmVisualRenderer().then((ready) => console.log(`[Nodi Visual UI] ${ready ? 'Motor gráfico preparado.' : 'Fallback textual ativo.'}`))

  // Registar Slash Commands em todas as guilds onde o bot está
  try {
    const applicationId = clientId || client.user?.id
    if (token && applicationId) {
      const rest = new REST({ version: '10' }).setToken(token)
      const guilds = client.guilds.cache
      if (guilds.size === 0) {
        console.warn('[XPK BOT] O bot não está em nenhuma guild para registar comandos.')
      } else {
        console.log(`\x1b[34m[XPK BOT] A registar Slash Commands em ${guilds.size} guild(s)...\x1b[0m`)
        const payload = commands.filter((command) => operationalCommandNames.has(command.name)).map((command) => command.toJSON())
        let registered = 0
        let failed = 0
        for (const guild of guilds.values()) {
          try {
            await rest.put(Routes.applicationGuildCommands(applicationId, guild.id), { body: payload })
            registered += 1
          } catch (err) {
            failed += 1
            const details = err.rawError?.errors ? JSON.stringify(err.rawError.errors).slice(0, 1200) : 'sem detalhes da API'
            console.error(`[XPK BOT] Falha ao registar slash commands em ${guild.name} (código ${err.code || err.status || 'desconhecido'}): ${details}`)
          }
        }
        console.log(`[XPK BOT] Sincronização de comandos: ${registered}/${guilds.size} guild(s) concluídas${failed ? `; ${failed} falha(s)` : ''}.`)
      }
    } else {
      console.error('[XPK BOT] Não foi possível determinar o ID da aplicação para sincronizar os comandos.')
    }
  } catch (err) {
    console.error(`[XPK BOT] Falha ao iniciar a sincronização de comandos (código ${err.code || err.status || 'desconhecido'}).`)
  }

  // Garantir canal de texto dedicado "🤖・respostas-ia" em cada guild
  for (const guild of client.guilds.cache.values()) {
    try {
      const existing = guild.channels.cache.find(
        (c) => c.isTextBased() && (c.name.includes('respostas-ia') || c.name.includes('chat-ia'))
      )
      if (!existing) {
        const cat = guild.channels.cache.find(
          (c) => c.type === ChannelType.GuildCategory && (c.name.toUpperCase().includes('COMUNIDADE') || c.name.toUpperCase().includes('BOT'))
        )
        const created = await guild.channels.create({
          name: '🤖・respostas-ia',
          type: ChannelType.GuildText,
          parent: cat ? cat.id : undefined,
          topic: 'Canal onde o bot regista as respostas dadas na chamada de voz e no chat.',
        }).catch(() => null)
        if (created) {
          Database.saveGuildSettings(guild.id, { ai_reply_channel_id: created.id })
          console.log(`\x1b[32m[XPK BOT] Canal 🤖・respostas-ia criado em ${guild.name}!\x1b[0m`)
        }
      } else {
        // Garantir que o ID está guardado na BD
        const settings = Database.getGuildSettings(guild.id)
        if (!settings?.ai_reply_channel_id) {
          Database.saveGuildSettings(guild.id, { ai_reply_channel_id: existing.id })
        }
      }
    } catch {}
  }

  // Criar canal de voz dedicado para falar com a IA em cada guild se ainda não existir
  for (const guild of client.guilds.cache.values()) {
    try {
      const aiVoice = guild.channels.cache.find(
        (c) => c.isVoiceBased() && (c.name.includes('Falar com a IA') || c.name.includes('falar-com-a-ia'))
      )
      if (!aiVoice) {
        const cat = guild.channels.cache.find(
          (c) => c.type === ChannelType.GuildCategory && c.name.includes('COMUNIDADE')
        )
        await guild.channels
          .create({
            name: '🎙️・Falar com a IA',
            type: ChannelType.GuildVoice,
            parent: cat ? cat.id : undefined,
            userLimit: 5,
          })
          .catch(() => {})
        console.log(`\x1b[32m[XPK BOT] Canal de voz 🎙️・Falar com a IA criado em ${guild.name}!\x1b[0m`)
      }
    } catch {}
  }

  // Auto-setup de jogos grátis + notificações (achievements/avisos) por servidor
  for (const guild of client.guilds.cache.values()) {
    try {
      const freeChan = await ensureFreeGamesChannel(guild)
      if (freeChan) {
        console.log(`[XPK BOT] Canal de jogos grátis: ${freeChan.name} em ${guild.name}`)
      }

      const settingsNow = Database.getGuildSettings(guild.id)
      let notifChannel = settingsNow?.achievements_channel_id
        ? guild.channels.cache.get(settingsNow.achievements_channel_id)
        : null
      if (!notifChannel || !notifChannel.isTextBased()) {
        notifChannel = guild.channels.cache.find(
          (c) => c.isTextBased() && (c.name.includes('notificacoes') || c.name.includes('notificações') || c.name.includes('notifications') || c.name.includes('avisos'))
        )
      }
      if (!notifChannel) {
        notifChannel = await guild.channels.create({
          name: '🔔・notificações',
          type: ChannelType.GuildText,
          parent: guild.channels.cache.find((c) => c.type === ChannelType.GuildCategory && /COMUNIDADE|BOT/.test(c.name.toUpperCase()))?.id,
          topic: '🔔 O bot avisa aqui as conquistas desbloqueadas e outras notificações.',
        }).catch(() => null)
        if (notifChannel) console.log(`[XPK BOT] Canal ${notifChannel.name} criado em ${guild.name}`)
      }
      if (notifChannel?.isTextBased()) {
        Database.saveGuildSettings(guild.id, { achievements_channel_id: notifChannel.id })
      }

      const seeded = ensureDefaultAchievements(guild.id)
      if (seeded > 0) console.log(`[XPK BOT] ${seeded} conquistas por defeito criadas em ${guild.name}`)

      const giveawayChan = await ensureGiveawaysChannel(guild)
      if (giveawayChan) console.log(`[XPK BOT] Canal de giveways: ${giveawayChan.name} em ${guild.name}`)

      const voiceRooms = await ensureVoiceStudioChannels(guild)
      if (voiceRooms.length) console.log(`[XPK BOT] ${voiceRooms.length} sala(s) de voz criada(s) em ${guild.name}`)
    } catch (err) {
      console.error(`[XPK BOT] Auto-setup extra falhou em ${guild.name}:`, err.message)
    }
  }

  // XP por tempo em call: ticker a cada 60s premia quem está num canal de voz
  setInterval(() => {
    for (const guild of client.guilds.cache.values()) {
      const voiceChannels = guild.channels.cache.filter((c) => c.isVoiceBased() && !/afk|inactivo|inativo/.test(c.name.toLowerCase()))
      for (const channel of voiceChannels.values()) {
        for (const member of channel.members.values()) {
          if (member.user.bot) continue
          if (member.voice.serverMute || member.voice.selfMute) continue
          processVoiceXpTick({ guild, member }).catch((err) => console.error('[VoiceXP]', err.message))
        }
      }
    }
  }, 60_000).unref()
  console.log('[XPK BOT] XP por tempo em call ativo (a cada 60s).')

  // Iniciar Servidor de Webhook para o TraceX
  startTraceXWebhookListener({ port: webhookPort, host: process.env.TRACEX_WEBHOOK_HOST || '127.0.0.1', secret: process.env.TRACEX_WEBHOOK_SECRET, sendReport: sendTraceXEmbed })

  // Iniciar verificador de Patch Notes (opcional)
  startPatchNotesChecker(client)

  // Iniciar verificador de jogos grátis (Epic + feeds)
  startFreeGamesChecker(client)

  // Iniciar verificador automático de giveaways
  startGiveawayChecker(client)
  startVoiceRetentionScheduler()

  // Iniciar Plataforma Web & Dashboard Oficial XPK
  try {
    const webPort = process.env.PORT || process.env.WEB_PORT || 3000
    await startWebServer(webPort, client)
  } catch (err) {
    console.error('[Web Platform] Não foi possível iniciar o servidor web:', err.message)
  }

  startupInitializationComplete = true
})

// 1.1 Tratador de Voz Falada em Tempo Real ao Microfone na Chamada (Exclusivo para o Sinox)
function isAuthorizedMaster(member, guild) {
  return isAuthorizedController(member, guild)
}

function canTranscribeVoice({ guildId, userId }) {
  return Boolean(guildId && userId && Database.hasVoiceConsent(guildId, userId))
}

async function handleVoiceSpeechDetected({ userId, text, guild, textChannel }) {
  try {
    const member = await guild.members.fetch(userId).catch(() => null)
    if (!member) return
    const isAdmin = isAuthorizedMaster(member, guild)
    const voiceChannelId = member.voice.channelId
    if (voiceChannelId === process.env.VOICE_ASSISTANT_CHANNEL_ID && Database.hasVoiceConsent(guild.id, userId)) {
      Database.saveTranscript({ guildId: guild.id, channelId: voiceChannelId, userId, transcript: text })
    }

    // Comando para calar / parar de falar
    if (isSilenceCommand(text)) {
      VoiceManager.stopSpeaking(guild.id)
      return
    }

    // Canal de resposta dedicado: prioriza 🤖・respostas-ia configurado ou guardado na BD
    const settings = Database.getGuildSettings(guild.id) || {}
    const aiChannel = settings.ai_reply_channel_id
      ? guild.channels.cache.get(settings.ai_reply_channel_id)
      : guild.channels.cache.find((c) => c.isTextBased() && (c.name.includes('respostas-ia') || c.name.includes('chat-ia')))

    const targetChannel = aiChannel?.isTextBased() ? aiChannel : textChannel ||
      guild.channels.cache.find((c) => c.name?.includes('comandos-bots') || c.isTextBased())

    const reply = await processAiMessage({
      prompt: text,
      guild: guild,
      channel: targetChannel || guild.channels.cache.first(),
      author: member.user,
      isAdmin,
    })

    if (reply) {
      if (targetChannel) {
        // Embed roxo neon no canal dedicado com o que foi falado e a resposta
        const { EmbedBuilder: Embed } = await import('discord.js')
        const voiceEmbed = new Embed()
          .setColor('#8B5CF6')
          .setAuthor({ name: `🎙️ ${member.displayName} falou:`, iconURL: member.displayAvatarURL() })
          .setDescription(`> ${text.slice(0, 300)}`)
          .addFields({ name: '✦ Noddy respondeu:', value: reply.slice(0, 1000) })
          .setTimestamp()
        await targetChannel.send({ embeds: [voiceEmbed] }).catch(() => {})
      }
      // Falar a confirmação direta em voz alta masculina de Portugal (PT-PT)
      await VoiceManager.speak(guild.id, reply)
    }
  } catch (err) {
    console.error('[Voice Speech Handler Error]:', err)
  }
}

// 2. Sistema de Mensagens, IA e Ganho de XP
client.on('messageCreate', async (message) => {
  if (message.author.bot || !message.guild) return

  // A moderação determinística corre antes de XP, IA e comandos para impedir
  // que conteúdo removido continue a acionar outros sistemas.
  const moderation = await moderateMessage(message)
  if (moderation.moderated) return

  // Nos tickets configurados, o assistente responde apenas em modo informativo.
  // Ações administrativas ficam sempre fora deste fluxo.
  if (await maybeHandleAiTicketMessage(message)) return

  // --- Comandos de música com prefixo "!" ---
  if (message.content.startsWith('!')) {
    const [cmd, ...rest] = message.content.slice(1).trim().split(/\s+/)
    const arg = message.content.slice(1).trim()
    const lowerCmd = cmd.toLowerCase()

    if (['play', 'p', 'tocar'].includes(lowerCmd)) {
      if (!arg) return message.reply('Usa `!play <nome ou link>` para tocar uma música.')
      if (!message.member.voice.channel) return message.reply('Entra primeiro num canal de voz.')
      try {
        if (!message.guild.members.me?.voice.channelId) {
          await VoiceManager.joinUserChannel(message.member, message.channel, handleVoiceSpeechDetected, canTranscribeVoice)
        }
        MusicManager.registerPlayer(message.guild.id, getAudioPlayer(message.guild.id))
        const err = await MusicManager.play({ guild: message.guild, member: message.member, textChannel: message.channel, query: arg })
        if (err) return message.reply(err)
        return
      } catch (err) {
        return message.reply(`Não consegui tocar: ${err.message}`)
      }
    }

    if (['pause', 'pausar', 'parar'].includes(lowerCmd)) {
      return message.reply(MusicManager.pause(message.guild.id))
    }

    if (['resume', 'continuar', 'play-resume'].includes(lowerCmd)) {
      return message.reply(MusicManager.resume(message.guild.id))
    }

    if (['skip', 's', 'saltar', 'next'].includes(lowerCmd)) {
      const res = MusicManager.skip(message.guild.id)
      return message.reply(res || '⏭️ A saltar para a próxima música.')
    }

    if (['stop', 'pararmusica', 'clear'].includes(lowerCmd)) {
      return message.reply(MusicManager.stop(message.guild.id))
    }

    if (['queue', 'fila', 'q', 'list'].includes(lowerCmd)) {
      return MusicManager.queue(message.guild.id, message.channel)
    }
  }

  // Interação com o Agente de IA (Menção direta ao bot ou no canal #ia-assistente)
  const isMentioned = client.user && message.mentions.has(client.user)
  const isAiChannel =
    message.channel.name?.includes('ia-assistente') ||
    message.channel.name?.includes('chat-ia') ||
    message.channel.name?.includes('comandos-bots') ||
    message.channel.name?.includes('bot-comandos')

  // 2.1 Suporte a Áudios e Mensagens de Voz no Discord (Transcrição Groq Whisper)
  const audioAttachment = message.attachments.find(
    (a) =>
      a.contentType?.startsWith('audio/') ||
      a.name?.endsWith('.ogg') ||
      a.name?.endsWith('.mp3') ||
      a.name?.endsWith('.wav') ||
      a.name?.endsWith('.m4a')
  )

  if (audioAttachment) {
    if (!message.guild || !Database.hasAudioConsent(message.guild.id, message.author.id)) {
      await message.reply('Para transcrever anexos de áudio, ativa primeiro `/audio consentimento-audio autorizar:true`.')
      return
    }
    if (audioAttachment.size > 8 * 1024 * 1024) {
      await message.reply('O áudio excede o limite de 8 MB para transcrição.')
      return
    }
    try {
      await message.channel.sendTyping()
      const transcribedText = await VoiceManager.transcribeAudio(audioAttachment.url)
      await message.reply(`🎙️ **Ouvi o teu áudio:** "*${transcribedText}*"`)

      const isAdmin = isAuthorizedMaster(message.member, message.guild)

      const reply = await processAiMessage({
        prompt: transcribedText,
        guild: message.guild,
        channel: message.channel,
        author: message.author,
        isAdmin,
      })

      if (reply) {
        await message.reply({ content: reply })
        // Se o bot estiver no canal de voz, fala também em voz alta!
        await VoiceManager.speak(message.guild.id, reply)
      }
      return
    } catch (err) {
      console.error('[Voice] Erro ao transcrever áudio:', err?.code || err?.name || 'transcription_error')
      await message.reply('❌ Não consegui transcrever o áudio com o Groq Whisper. Tenta novamente!').catch(() => {})
      return
    }
  }

  if (isMentioned || isAiChannel) {
    let prompt = message.content.replace(new RegExp(`<@!?${client.user.id}>`, 'g'), '').trim()
    if (prompt.length > 0) {
      try {
        await message.channel.sendTyping()

        const isAdmin = isAuthorizedMaster(message.member, message.guild)

        // Comandos de voz (entrar/sair/calar) apenas para controladores autorizados
        if (isSilenceCommand(prompt)) {
          if (!isAdmin) return
          VoiceManager.stopSpeaking(message.guild.id)
          return
        }

        // Comandos rápidos de voz: entrar / sair da call
        const lower = prompt.toLowerCase()
        if (lower.includes('entra na call') || lower.includes('vem call') || lower.includes('entra no canal de voz') ||
            lower.includes('sai da call') || lower.includes('desconecta da call') || lower.includes('sai do canal de voz')) {
          if (!isAdmin) return await message.reply('Apenas os controladores autorizados podem ordenar a voz do bot.')
          if (lower.includes('entra na call') || lower.includes('vem call') || lower.includes('entra no canal de voz')) {
            const res = await VoiceManager.joinUserChannel(message.member, message.channel, handleVoiceSpeechDetected, canTranscribeVoice)
            if (res.success) MusicManager.registerPlayer(message.guild.id, getAudioPlayer(message.guild.id))
            return await message.reply(res.message)
          } else {
            const res = VoiceManager.leaveChannel(message.guild.id)
            MusicManager.reset(message.guild.id)
            return await message.reply(res.message)
          }
        }

        const reply = await processAiMessage({
          prompt,
          guild: message.guild,
          channel: message.channel,
          author: message.author,
          isAdmin,
        })

        if (reply) {
          if (reply.length <= 2000) {
            await message.reply({ content: reply })
          } else {
            const chunks = reply.match(/[\s\S]{1,1950}/g) || [reply]
            for (const chunk of chunks) {
              await message.reply({ content: chunk })
            }
          }
          // Fala também em voz alta se estiver na call
          await VoiceManager.speak(message.guild.id, reply)
        }
      } catch (err) {
        console.error('[IA] Erro ao responder mensagem:', err)
        await message.reply({ content: '❌ Ocorreu um erro ao processar o teu pedido com o assistente de IA.' }).catch(() => {})
      }
    }
  }

  // Ganho de XP Progressivo em SQLite (com cooldown anti-spam de 60s e level-up discreto)
  await processMessageXp(message).catch((err) => console.error('[XP Error]:', err.message))
})

// Auto-setup na hora: sempre que um canal é (re)criado — pelo bot ou por staff —
// publica o painel correspondente (regras, boas-vindas, ticket, giveways, notificações).
// Idempotente via tabela channel_setup.
client.on('channelCreate', async (channel) => {
  try {
    // Não publicar painéis em canais que o próprio arranque acabou de criar.
    if (!startupInitializationComplete) return
    const guild = channel.guild
    if (!guild) return
    await autoSetupCreatedChannel(guild, channel)
  } catch (err) {
    console.error('[AutoSetup channelCreate]', err.message)
  }
})

// 3. Sistema de Salas de Voz Temporárias (Join-to-Create)
const tempVoiceChannels = new Set()

client.on('voiceStateUpdate', async (oldState, newState) => {
  // Atividade de voz (AFK/XP) apenas para membros humanos
  if (newState.member && !newState.member.user.bot) {
    markVoiceActivity(newState.guild.id, newState.member.id)
  }

  // Achievements: tempo em voz
  const humanMember = newState.member && !newState.member.user.bot ? newState.member : null
  if (humanMember) {
    if (newState.channelId && oldState.channelId !== newState.channelId) {
      trackVoiceStart(newState.guild.id, newState.member.id)
    }
    if (!newState.channelId && oldState.channelId) {
      trackVoiceEnd(newState.guild, newState.member.id).catch(() => {})
    }
  }

  // Membro entrou num canal de voz
  if (newState.channelId && newState.channel && newState.member && !newState.member.user.bot) {
    const chName = newState.channel.name.toLowerCase()

    if (chName.includes('criar sala')) {
      let userLimit = 0
      if (chName.includes('duo')) userLimit = 2
      else if (chName.includes('trio')) userLimit = 3
      else if (chName.includes('squad') || chName.includes('5v5')) userLimit = 5

      const category = newState.channel.parent

      try {
        const createdChannel = await newState.guild.channels.create({
          name: `🔊 Sala de ${newState.member.displayName}`,
          type: ChannelType.GuildVoice,
          parent: category ? category.id : undefined,
          userLimit: userLimit,
          permissionOverwrites: [
            {
              id: newState.member.id,
              allow: [PermissionsBitField.Flags.ManageChannels, PermissionsBitField.Flags.MoveMembers],
            },
          ],
        })

        tempVoiceChannels.add(createdChannel.id)
        await newState.member.voice.setChannel(createdChannel)
      } catch (err) {
        console.error('Falha ao criar sala temporária:', err)
      }
    }
  }

  // Auto-conexão ao entrar na sala de voz da IA
  if (newState.channelId && newState.channel && newState.member && !newState.member.user.bot) {
    const chName = newState.channel.name.toLowerCase()
    if (newState.channel.id === process.env.VOICE_ASSISTANT_CHANNEL_ID || chName.includes('falar com a ia') || chName.includes('ia') || chName.includes('assistente')) {
      if (newState.channel.id !== process.env.VOICE_ASSISTANT_CHANNEL_ID && !isAuthorizedMaster(newState.member, newState.guild)) return
      const textChannel = newState.guild.channels.cache.find(
        (c) => c.name.includes('comandos-bots') || c.isTextBased()
      )
      await VoiceManager.joinUserChannel(newState.member, textChannel, handleVoiceSpeechDetected, canTranscribeVoice)
      MusicManager.registerPlayer(newState.guild.id, getAudioPlayer(newState.guild.id))
    }
  }

  // Membro saiu de um canal de voz
  if (oldState.channelId && oldState.channel) {
    const chName = oldState.channel.name.toLowerCase()
    if (chName.includes('falar com a ia') || chName.includes('ia') || chName.includes('assistente')) {
      const humans = oldState.channel.members.filter((m) => !m.user.bot)
      if (humans.size === 0) {
        VoiceManager.leaveChannel(oldState.guild.id)
        MusicManager.reset(oldState.guild.id)
      }
    }

    if (tempVoiceChannels.has(oldState.channel.id) && oldState.channel.members.size === 0) {
      tempVoiceChannels.delete(oldState.channel.id)
      await oldState.channel.delete().catch(() => {})
    }
  }
})

// 3.5 Boas-vindas: Novo membro entra no servidor
client.on('guildMemberAdd', async (member) => {
  try {
    const guild = member.guild
    // Procura canal de boas-vindas
    const welcomeChannel = guild.channels.cache.find(
      (c) =>
        c.isTextBased() &&
        (c.name.includes('boas-vindas') ||
          c.name.includes('bem-vindo') ||
          c.name.includes('welcome') ||
          c.name.includes('entrada') ||
          c.name.includes('membros'))
    )
    if (!welcomeChannel) return

    const rulesChannel = guild.channels.cache.find((c) => c.name.includes('regras'))
    const cargosChannel = guild.channels.cache.find((c) => c.name.includes('cargos') || c.name.includes('roles'))
    const generalChannel = guild.channels.cache.find((c) => c.name.includes('geral') || c.name.includes('general'))
    const lfgChannel = guild.channels.cache.find((c) => c.isTextBased() && c.name.includes('procurar-jogadores'))
    const voiceChannel = guild.channels.cache.find((c) => c.isVoiceBased() && c.name.includes('Falar com a IA'))

    const welcomeEmbed = new EmbedBuilder()
      .setColor('#8B5CF6')
      .setAuthor({ name: `${guild.name}  /  NOVO MEMBRO`, iconURL: guild.iconURL({ size: 128 }) || undefined })
      .setTitle(`Bem-vindo/a, ${member.user.globalName || member.user.username}.`)
      .setDescription(
        `A comunidade ficou maior — ainda bem que chegaste. 🇵🇹\nEscolhe por onde queres começar:`
      )
      .addFields(
        ...(rulesChannel ? [{ name: '01  ·  REGRAS', value: `${rulesChannel}`, inline: true }] : []),
        ...(cargosChannel ? [{ name: '02  ·  CARGOS', value: `${cargosChannel}`, inline: true }] : []),
        ...(generalChannel ? [{ name: '03  ·  COMUNIDADE', value: `${generalChannel}`, inline: true }] : []),
        ...(lfgChannel ? [{ name: '04  ·  EQUIPA', value: `Usa `/lfg` ou visita ${lfgChannel}.`, inline: true }] : []),
        ...(voiceChannel ? [{ name: '05  ·  VOZ', value: `${voiceChannel}`, inline: true }] : []),
        { name: 'PRECISAS DE AJUDA?', value: 'Abre um ticket com `/ticket`.' }
      )
      .setThumbnail(member.user.displayAvatarURL({ size: 256 }))
      .setFooter({ text: `${guild.name}  •  Membro #${guild.memberCount}` })
      .setTimestamp()

    await welcomeChannel.send({ content: `${member}`, embeds: [welcomeEmbed] }).catch(() => {})
  } catch (err) {
    console.error('[guildMemberAdd] Erro:', err.message)
  }
})

// 3.6 Bot adicionado a um novo servidor — criar canal 🤖・respostas-ia automaticamente
client.on('guildCreate', async (guild) => {
  try {
    await new Promise((r) => setTimeout(r, 2000)) // aguardar sync inicial de canais
    const guide = await ensureFirstJoinGuide(guild, Database)
    if (guide.created) console.log(`[Nodi] Guia privado criado em ${guild.name}.`)
    const existing = guild.channels.cache.find(
      (c) => c.isTextBased() && (c.name.includes('respostas-ia') || c.name.includes('chat-ia'))
    )
    if (!existing) {
      const cat = guild.channels.cache.find(
        (c) => c.type === ChannelType.GuildCategory && (c.name.toUpperCase().includes('BOT') || c.name.toUpperCase().includes('COMUNIDADE'))
      )
      const created = await guild.channels
        .create({
          name: '🤖・respostas-ia',
          type: ChannelType.GuildText,
          parent: cat ? cat.id : undefined,
          topic: 'Canal onde o bot regista as respostas dadas na chamada de voz e no chat.',
        })
        .catch(() => null)
      if (created) {
        Database.saveGuildSettings(guild.id, { ai_reply_channel_id: created.id })
        console.log(`\x1b[32m[XPK BOT] Canal 🤖・respostas-ia criado em novo servidor ${guild.name}!\x1b[0m`)
      }
    }
  } catch (err) {
    console.error('[guildCreate] Erro ao criar canal IA:', err.message)
  }
})

// 4. Tratamento de Comandos e Interações (LFG, Tickets e Botões)
client.on('interactionCreate', async (interaction) => {
  installNodiInteractionUI(interaction)
  try {
    await handleInteraction(interaction)
  } catch (err) {
    console.error('[Interaction] Erro ao processar interação:', err)
    try {
      if (!interaction.replied && !interaction.deferred) {
        await interaction.reply({ content: '❌ Ocorreu um erro inesperado ao processar a interação.', ephemeral: true })
      } else {
        await interaction.editReply({ content: '❌ Ocorreu um erro inesperado ao processar a interação.' })
      }
    } catch {}
  }
})

async function handleInteraction(interaction) {
  if (!interaction.guild) return
  if (isNodiNavigation(interaction)) return handleNodiNavigation(interaction)
  if (isCommunityPollVote(interaction)) return handleCommunityPollVote(interaction)
  if (interaction.isButton() && interaction.customId.startsWith('achievements_nav:')) {
    await interaction.deferUpdate()
    const page = interaction.customId.split(':')[1]
    const payload = page === 'catalog'
      ? { embeds: [buildAchievementsListEmbed(interaction.guild)] }
      : { embeds: [buildUserAchievementsEmbed(interaction.guild, interaction.user, Database.getUserAchievements(interaction.guild.id, interaction.user.id))] }
    payload.components = [new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('achievements_nav:mine').setLabel('As minhas').setEmoji('🏅').setStyle(page === 'mine' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(page === 'mine'),
      new ButtonBuilder().setCustomId('achievements_nav:catalog').setLabel('Catálogo').setEmoji('🏆').setStyle(page === 'catalog' ? ButtonStyle.Primary : ButtonStyle.Secondary).setDisabled(page === 'catalog')
    )]
    return interaction.editReply(payload)
  }
  // Comandos de Barra (Slash)
  if (interaction.isChatInputCommand()) {
    const rawCommandName = interaction.commandName
    const subcommand = interaction.options.getSubcommand(false)
    const commandName = resolveCommandRoute(rawCommandName, subcommand)
    if (!commandName) {
      return interaction.reply({ content: 'Este comando ainda não tem uma ação associada.', ephemeral: true })
    }

    if (commandName === 'nodi-home') {
      return interaction.reply(await buildNodiAppPayload(interaction, 'home', { ephemeral: true }))
    }

    if (commandName === 'utility-remind') return interaction.reply(createReminderPayload(interaction))
    if (commandName === 'utility-reminders') return interaction.reply(listRemindersPayload(interaction))

    if (commandName.startsWith('utility-')) {
      return handleUtilityCommand(interaction, commandName)
    }

    if (commandName === 'poll-create') {
      const options = [1, 2, 3, 4].map((index) => interaction.options.getString(`opcao-${index}`)).filter(Boolean)
      return interaction.reply(createCommunityPoll({
        guildId: interaction.guild.id,
        creatorId: interaction.user.id,
        question: interaction.options.getString('pergunta', true),
        options,
      }))
    }

    if (commandName === 'suggestion-create') {
      return interaction.reply(createCommunityPoll({
        guildId: interaction.guild.id,
        creatorId: interaction.user.id,
        question: interaction.options.getString('sugestao', true),
        options: ['Apoio', 'Não apoio'],
        kind: 'suggestion',
      }))
    }

    // Segunda barreira independente do Discord: toda a matriz de gestão exige
    // Administrador na guild atual, mesmo se a lista de comandos estiver antiga.
    if (COMMAND_PERMISSION_MATRIX[commandName] &&
        !interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
      return interaction.reply({
        content: '🔒 Este comando está reservado a membros com **Administrador** neste servidor.',
        ephemeral: true,
      })
    }

    if (commandName === 'voice-consent') {
      const allowed = interaction.options.getBoolean('autorizar')
      if (allowed) Database.giveVoiceConsent(interaction.guild.id, interaction.user.id)
      else Database.revokeVoiceConsent(interaction.guild.id, interaction.user.id)
      return interaction.reply({ content: allowed ? 'Consentimento registado. As tuas falas no canal dedicado serão enviadas para transcrição externa e guardadas.' : 'Consentimento removido. As próximas falas não serão processadas; os registos anteriores mantêm-se guardados.', ephemeral: true })
    }

    if (commandName === 'audio-consent') {
      const allowed = interaction.options.getBoolean('autorizar')
      if (allowed) Database.giveAudioConsent(interaction.guild.id, interaction.user.id)
      else Database.revokeAudioConsent(interaction.guild.id, interaction.user.id)
      return interaction.reply({ content: allowed ? 'Consentimento registado. Os teus anexos de áudio podem ser enviados ao serviço externo para transcrição.' : 'Consentimento removido. Os teus próximos anexos de áudio não serão enviados para transcrição.', ephemeral: true })
    }

    if (commandName === 'limpar') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageMessages)) {
        return interaction.reply({ content: 'Precisas da permissão **Gerir mensagens** para usar este comando.', ephemeral: true })
      }
      if (!interaction.channel?.isTextBased() || !interaction.channel.bulkDelete) {
        return interaction.reply({ content: 'Este canal não permite limpeza em lote.', ephemeral: true })
      }
      if (!interaction.options.getBoolean('confirmar', true)) {
        return interaction.reply({ content: 'Nada foi apagado. Executa novamente com `confirmar:true` para confirmar.', ephemeral: true })
      }
      const botMember = interaction.guild.members.me
      if (!botMember?.permissionsIn(interaction.channel).has(PermissionsBitField.Flags.ManageMessages)) {
        return interaction.reply({ content: 'Não tenho a permissão **Gerir mensagens** neste canal.', ephemeral: true })
      }
      const quantity = interaction.options.getInteger('quantidade', true)
      try {
        const deleted = await interaction.channel.bulkDelete(quantity, true)
        Database.logModeration({ guildId: interaction.guild.id, actorId: interaction.user.id, action: 'CLEAR_MESSAGES', reason: `count=${deleted.size};channel=${interaction.channel.id}` })
        return interaction.reply({ content: `🧹 Apaguei ${deleted.size} mensagem(ns) recentes. Mensagens com mais de 14 dias são ignoradas pelo Discord.`, ephemeral: true })
      } catch (error) {
        console.error('[limpar]', error?.code || 'discord_api_error')
        return interaction.reply({ content: 'Não consegui limpar as mensagens. Verifica as permissões do canal e tenta novamente.', ephemeral: true })
      }
    }

    if (commandName === 'mod-warn') {
      await interaction.deferReply({ ephemeral: true })
      const result = await ModerationService.warn({
        guild: interaction.guild,
        actor: interaction.member,
        target: interaction.options.getUser('membro', true).id,
        reason: interaction.options.getString('motivo', true),
      })
      return interaction.editReply(result.message)
    }

    if (commandName === 'mod-timeout') {
      await interaction.deferReply({ ephemeral: true })
      const result = await ModerationService.timeout({
        guild: interaction.guild,
        actor: interaction.member,
        target: interaction.options.getUser('membro', true).id,
        minutes: interaction.options.getInteger('minutos', true),
        reason: interaction.options.getString('motivo') || 'Sem motivo indicado',
      })
      return interaction.editReply(result.message)
    }

    if (commandName === 'mod-kick') {
      await interaction.deferReply({ ephemeral: true })
      const result = await ModerationService.kick({
        guild: interaction.guild,
        actor: interaction.member,
        target: interaction.options.getUser('membro', true).id,
        reason: interaction.options.getString('motivo') || 'Sem motivo indicado',
      })
      return interaction.editReply(result.message)
    }

    if (commandName === 'mod-ban') {
      await interaction.deferReply({ ephemeral: true })
      const result = await ModerationService.ban({
        guild: interaction.guild,
        actor: interaction.member,
        target: interaction.options.getUser('membro', true).id,
        reason: interaction.options.getString('motivo') || 'Sem motivo indicado',
        deleteDays: interaction.options.getInteger('apagar-dias') || 0,
      })
      return interaction.editReply(result.message)
    }

    if (commandName === 'mod-unban') {
      await interaction.deferReply({ ephemeral: true })
      const result = await ModerationService.unban({
        guild: interaction.guild,
        actor: interaction.member,
        targetId: interaction.options.getString('id', true),
        reason: interaction.options.getString('motivo') || 'Sem motivo indicado',
      })
      return interaction.editReply(result.message)
    }

    if (commandName === 'voice-data-delete') {
      if (!interaction.options.getBoolean('confirmar')) {
        return interaction.reply({ content: 'Nada foi apagado. Executa novamente com `confirmar:true` para eliminar as tuas transcrições guardadas nesta comunidade.', ephemeral: true })
      }
      const deleted = Database.deleteOwnVoiceTranscripts(interaction.guild.id, interaction.user.id)
      return interaction.reply({ content: `Eliminação concluída: ${deleted} transcrição(ões) tua(s) removida(s) desta comunidade. A ação foi registada sem guardar o conteúdo.`, ephemeral: true })
    }

    if (commandName === 'voice-retention') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: 'Precisas da permissão **Gerir servidor** para configurar a retenção.', ephemeral: true })
      }
      const days = interaction.options.getInteger('dias', true)
      try {
        if (days === 0) {
          Database.disableVoiceRetention(interaction.guild.id, interaction.user.id)
          return interaction.reply({ content: 'Retenção automática desativada. Os dados existentes não foram removidos.', ephemeral: true })
        }
        Database.setVoiceRetentionDays(interaction.guild.id, days, interaction.user.id)
        return interaction.reply({ content: `Retenção configurada para ${days} dias. As transcrições mais antigas serão apagadas na próxima execução diária; a política foi registada.`, ephemeral: true })
      } catch (error) {
        if (/no such table/i.test(error?.message || '')) return interaction.reply({ content: 'A base ainda não tem a migração de retenção. Aplica-a primeiro numa cópia validada com `npm run db:migrate -- --database <cópia.sqlite> --apply`.', ephemeral: true })
        console.error('[voice-retention]', error?.code || 'configuration_error')
        return interaction.reply({ content: 'Não foi possível guardar a política de retenção.', ephemeral: true })
      }
    }

    if (commandName === 'ia-canal') {
      if (!isAuthorizedMaster(interaction.member, interaction.guild)) return interaction.reply({ content: 'Apenas os controladores autorizados podem usar este comando.', ephemeral: true })
      const channel = interaction.options.getChannel('canal')
      if (!channel?.isTextBased()) return interaction.reply({ content: 'Escolhe um canal de texto.', ephemeral: true })
      Database.saveGuildSettings(interaction.guild.id, { ai_reply_channel_id: channel.id })
      return interaction.reply({ content: `Canal de resposta configurado: ${channel}. As respostas por voz a partir de agora serão escritas aqui.`, ephemeral: true })
    }

    if (commandName === 'play') {
      if (!interaction.member.voice.channel) return interaction.reply({ content: 'Entra primeiro num canal de voz.', ephemeral: true })
      const url = interaction.options.getString('url')
      try {
        if (!interaction.guild.members.me?.voice.channelId) {
          await VoiceManager.joinUserChannel(interaction.member, interaction.channel, handleVoiceSpeechDetected, canTranscribeVoice)
        }
        MusicManager.registerPlayer(interaction.guild.id, getAudioPlayer(interaction.guild.id))
        const err = await MusicManager.play({
          guild: interaction.guild,
          member: interaction.member,
          textChannel: interaction.channel,
          query: url,
        })
        if (err) return interaction.reply({ content: err, ephemeral: true })
        return interaction.reply({ content: '🎵 Música adicionada à fila.', ephemeral: true })
      } catch (err) {
        return interaction.reply({ content: `Não consegui tocar: ${err.message}`, ephemeral: true })
      }
    }

    if (commandName === 'skip') {
      const res = MusicManager.skip(interaction.guild.id)
      return interaction.reply({ content: res || '⏭️ A saltar para a próxima música.', ephemeral: true })
    }

    if (commandName === 'music-pause') {
      return interaction.reply({ content: MusicManager.pause(interaction.guild.id), ephemeral: true })
    }

    if (commandName === 'music-resume') {
      return interaction.reply({ content: MusicManager.resume(interaction.guild.id), ephemeral: true })
    }

    if (commandName === 'music-stop') {
      return interaction.reply({ content: MusicManager.stop(interaction.guild.id), ephemeral: true })
    }

    if (commandName === 'music-queue') {
      const queue = MusicManager.getQueue(interaction.guild.id)
      const description = queue.length
        ? queue.slice(0, 15).map((track, index) => `${index === 0 ? '▶️' : `**${index + 1}.**`} ${track.title}`).join('\n')
        : 'A fila está vazia. Usa `/audio tocar` para adicionar uma música.'
      return interaction.reply({ embeds: [new EmbedBuilder().setColor('#8B5CF6').setTitle(`Fila de reprodução · ${queue.length}`).setDescription(description)], ephemeral: true })
    }

    if (commandName === 'afk-settings') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) return interaction.reply({ content: 'Sem permissão.', ephemeral: true })
      const afkChannel = interaction.options.getChannel('canal')
      const minutes = interaction.options.getInteger('minutos')
      if (!afkChannel?.isVoiceBased()) return interaction.reply({ content: 'Escolhe um canal de voz.', ephemeral: true })
      Database.saveGuildSettings(interaction.guild.id, { afk_channel_id: afkChannel.id, afk_delay_ms: minutes * 60000 })
      return interaction.reply({ content: `AFK configurado: ${afkChannel} após ${minutes} min.`, ephemeral: true })
    }

    if (commandName === 'server-analyze') {
      const analysis = analyzeServer(interaction.guild)
      const style = analysis.style.separator ? `separador “${analysis.style.separator}”` : 'sem separador dominante'
      return interaction.reply({
        embeds: [new EmbedBuilder()
          .setColor('#5865F2')
          .setTitle(`Análise — ${analysis.guild.name}`)
          .setDescription(`**${analysis.guild.memberCount}** membros · **${analysis.counts.roles}** cargos\n\n${analysis.categories.map((category) => `**${category.name}**\n${category.channels.map((channel) => `• ${channel.name}`).join('\n') || '• sem canais'}`).join('\n\n').substring(0, 3500) || 'Sem categorias.'}`)
          .addFields({ name: 'Estilo detetado', value: `${style}; ${analysis.style.emojiPrefix ? 'uso frequente de emojis' : 'uso discreto de emojis'}; ${analysis.style.categoryUppercase ? 'categorias em maiúsculas' : 'capitalização mista'}` })
          .setFooter({ text: `Acesso: ${accessLevel(interaction.member)}` })],
        ephemeral: true,
      })
    }

    if (['server-control', 'server-audit', 'server-bans', 'server-invites'].includes(commandName)) {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) return interaction.reply({ content:'Precisas de **Gerir servidor** para consultar esta área.', ephemeral:true })
      await interaction.deferReply({ ephemeral:true })
      const state = await getServerControlSnapshot(interaction.guild)
      if (commandName === 'server-control') {
        return interaction.editReply({ embeds:[new EmbedBuilder().setColor(state.lockdown ? '#EF4444' : '#22C55E').setTitle(`Centro do servidor · ${interaction.guild.name}`).setDescription(`**${state.counts.members}** membros · **${state.counts.channels}** canais · **${state.counts.roles}** cargos\n**${state.counts.emojis}** emojis · **${state.counts.stickers}** stickers · **${state.counts.integrations}** integrações\n\nLockdown: **${state.lockdown ? 'ATIVO' : 'inativo'}** · Boost tier: **${state.profile.premiumTier}**`).addFields({ name:'Recursos Discord', value:state.profile.features.slice(0, 20).join(', ') || 'Nenhum recurso especial ativo.' })] })
      }
      if (commandName === 'server-audit') {
        const lines = state.audit.slice(0, 15).map((entry) => `• **${entry.executor}** · ação ${entry.action}${entry.target ? ` → ${entry.target}` : ''}${entry.reason ? ` · ${entry.reason}` : ''}`)
        return interaction.editReply({ embeds:[new EmbedBuilder().setColor('#5865F2').setTitle('Auditoria recente').setDescription(lines.join('\n').slice(0, 3900) || 'Sem registos disponíveis ou sem permissão para os consultar.')] })
      }
      if (commandName === 'server-bans') {
        const lines = state.bans.map((ban) => `• **${ban.tag}** · ${ban.reason || 'Sem motivo registado'}`)
        return interaction.editReply({ embeds:[new EmbedBuilder().setColor('#EF4444').setTitle(`Banimentos · ${state.counts.bans}`).setDescription(lines.join('\n').slice(0, 3900) || 'Não existem banimentos visíveis.')] })
      }
      const lines = state.invites.map((invite) => `• \`${invite.code}\` · ${invite.uses} utilizações${invite.maxUses ? `/${invite.maxUses}` : ''} · <#${invite.channelId}>`)
      return interaction.editReply({ embeds:[new EmbedBuilder().setColor('#38BDF8').setTitle(`Convites ativos · ${state.counts.invites}`).setDescription(lines.join('\n').slice(0, 3900) || 'Não existem convites ativos visíveis.')] })
    }

    if (commandName === 'server-lockdown') {
      if (interaction.guild.ownerId !== interaction.user.id) return interaction.reply({ content:'👑 O lockdown global é exclusivo do **dono do servidor**.', ephemeral:true })
      const action = interaction.options.getString('acao', true)
      await interaction.deferReply({ ephemeral:true })
      try {
        const result = action === 'deactivate'
          ? await deactivateServerLockdown(interaction.guild, interaction.user.id)
          : await activateServerLockdown(interaction.guild, interaction.user.id)
        return interaction.editReply(action === 'deactivate'
          ? `🔓 Lockdown terminado. **${result.restored}** canais restaurados${result.failed ? `; ${result.failed} falharam` : ''}.`
          : `🚨 Lockdown ativado. **${result.changed}** canais bloqueados${result.failed ? `; ${result.failed} falharam` : ''}.`)
      } catch (error) {
        return interaction.editReply(`Não foi possível alterar o lockdown: ${error.message}`)
      }
    }

    if (commandName === 'server-owner-build') {
      if (interaction.guild.ownerId !== interaction.user.id) {
        return interaction.reply({ content: '👑 Este comando é exclusivo do **dono do servidor**. Ter Administrador não é suficiente.', ephemeral: true })
      }
      const request = interaction.options.getString('prompt', true).trim()
      await interaction.deferReply({ ephemeral: true })
      try {
        const architecturePrompt = `${request}\n\nCria uma estrutura completa e pronta a usar. Inclui, quando fizer sentido: informação e regras, onboarding, anúncios, comunidade, suporte e tickets, moderação e auditoria, criadores e alertas, procura de equipa por jogo, eventos, níveis e conquistas, voz, staff privada e arquivo. Cria cargos de dono, administração, moderação, suporte, membros e integrações sem atribuir Administrator a cargos comuns. Não apagues nada existente.`
        const blueprint = await buildBlueprint(interaction.guild, architecturePrompt)
        const itemCount = blueprint.roles.length + blueprint.categories.length + blueprint.categories.reduce((total, category) => total + category.channels.length, 0)
        if (!itemCount) return interaction.editReply('Não consegui produzir um plano completo. Tenta descrever o objetivo e o tema do servidor com mais detalhe.')
        return interaction.editReply(createConfirmation({
          guildId: interaction.guild.id,
          actorId: interaction.user.id,
          kind: 'blueprint',
          payload: { blueprint, ownerBuild: true },
          title: 'Construir e configurar o servidor inteiro?',
          description: `${blueprint.summary}\n\n**Cargos:** ${blueprint.roles.length}\n**Categorias:** ${blueprint.categories.length}\n**Canais:** ${blueprint.categories.reduce((total, category) => total + category.channels.length, 0)}\n\nDepois da estrutura, o Noddy liga tickets com assistente seguro, AutoMod base, conquistas, salas de voz e canais detetados. Nada existente é apagado.`,
        }))
      } catch (error) {
        console.error('[Owner server build]', error)
        return interaction.editReply(`Não consegui preparar o servidor: ${error.message}`)
      }
    }

    if (commandName === 'server-blueprint') {
      // Permissão de Administrador nativa obrigatória (não apenas controladores autorizados)
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem usar `/servidor desenhar`.', ephemeral: true })
      }
      const refer = (interaction.options.getString('referencia') || '').trim()
      const copiar = interaction.options.getBoolean('copiar') || false
      const referenceGuild = refer
        ? interaction.client.guilds.cache.find((g) => g.id === refer || g.name.toLowerCase() === refer.toLowerCase())
        : null
      const snapshotRecord = !referenceGuild && refer ? Database.findServerSnapshot(refer) : null
      if (refer && !referenceGuild && !snapshotRecord) {
        return interaction.reply({ content: `Servidor de referência "${refer}" não encontrado. O bot tem de estar nesse servidor (usa o nome ou o ID), ou usa um **snapshot** exportado com \`/servidor exportar\` e importado com \`/servidor importar\`.`, ephemeral: true })
      }

      // MODO CÓPIA TOTAL: /server-blueprint referencia:<ID> copiar:true
      if (copiar) {
        if (!referenceGuild && !snapshotRecord) {
          return interaction.reply({ content: 'O modo **copiar** precisa do campo **referencia** com o ID (ou nome) do servidor a copiar, ou de um snapshot importado.', ephemeral: true })
        }
        await interaction.deferReply({ ephemeral: true })
        try {
          const snapshotBlueprint = snapshotRecord ? JSON.parse(snapshotRecord.data) : null
          if (snapshotRecord && !buildCloneBlueprintFromSnapshot(snapshotBlueprint)) {
            return interaction.editReply('O snapshot encontrado está em formato inválido ou vazio.')
          }
          const blueprint = referenceGuild
            ? await buildCloneBlueprint(referenceGuild)
            : buildCloneBlueprintFromSnapshot(snapshotBlueprint)
          const itemCount = blueprint.roles.length + blueprint.topChannels.length + blueprint.categories.reduce((total, category) => total + 1 + category.channels.length, 0)
          if (!itemCount) return interaction.editReply('O servidor de referência não tem itens copiáveis (sem cargos geríveis e sem canais).')
          const sourceLabel = referenceGuild
            ? `"${referenceGuild.name}"`
            : `"${snapshotRecord.source_name}" (snapshot \`${snapshotRecord.id}\` capturado em ${new Date(snapshotRecord.captured_at).toLocaleDateString()})`
          return interaction.editReply(createConfirmation({
            guildId: interaction.guild.id,
            actorId: interaction.user.id,
            kind: 'blueprint',
            payload: { blueprint },
            title: `Copiar ${sourceLabel} para este servidor?`,
            description:
              `${blueprint.summary}\n\n` +
              `**Cargos:** ${blueprint.roles.length}\n` +
              `**Categorias:** ${blueprint.categories.length}\n` +
              `**Canais:** ${blueprint.topChannels.length + blueprint.categories.reduce((t, c) => t + c.channels.length, 0)}\n\n` +
              `⚠️ Será feita uma cópia 1:1 da estrutura e permissões. Cargos geridos por bots/boosts e cargos acima do cargo do bot são ignorados. Nada existente é apagado.`,
          }))
        } catch (err) {
          console.error('[Blueprint clone]', err)
          return interaction.editReply(`Não consegui gerar a cópia: ${err.message}`)
        }
      }

      let prompt = (interaction.options.getString('prompt') || '').trim()
      const notesChannel = interaction.options.getChannel('canal')
      if (notesChannel) {
        if (!notesChannel.isTextBased()) {
          return interaction.reply({ content: 'O campo **canal** tem de ser um canal de texto (não serve voz/categoria).', ephemeral: true })
        }
        try {
          const notes = await readPlannerPrompt(notesChannel, 100)
          if (notes) {
            prompt = prompt ? `${prompt}\n\n${notes}` : notes
          }
        } catch (err) {
          console.error('[Blueprint] Erro a ler canal de notas:', err.message)
        }
      }
      if (!prompt) return interaction.reply({ content: 'Escreve o prompt no campo **prompt** ou escolhe o campo **canal** com as notas para o plano.', ephemeral: true })
      await interaction.deferReply({ ephemeral: true })
      try {
        const blueprint = await buildBlueprint(interaction.guild, prompt, referenceGuild)
        const itemCount = blueprint.roles.length + blueprint.categories.length + blueprint.categories.reduce((total, category) => total + category.channels.length, 0)
        if (!itemCount) return interaction.editReply('Não consegui criar um plano suficiente a partir desse pedido. Escreve os canais/categorias que queres.')
        return interaction.editReply(createConfirmation({
          guildId: interaction.guild.id,
          actorId: interaction.user.id,
          kind: 'blueprint',
          payload: { blueprint },
          title: 'Aplicar plano do servidor?',
          description: `${blueprint.summary}\n\n**Cargos:** ${blueprint.roles.map((r) => r.name).join(', ') || 'nenhum'}\n**Categorias:** ${blueprint.categories.map((category) => `${category.name} (${category.channels.length} canais)`).join(', ')}\n\nSerão criados até ${itemCount} itens. Nada existente será apagado.`,
        }))
      } catch (err) {
        console.error('[Blueprint]', err)
        return interaction.editReply(`Não consegui gerar o plano: ${err.message}`)
      }
    }

    if (commandName === 'server-undo-last') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem usar o `/server-undo-last`.', ephemeral: true })
      }
      const undo = Database.getLatestUndo(interaction.guild.id, interaction.user.id)
      if (!undo) return interaction.reply({ content: 'Não existe um plano teu para desfazer.', ephemeral: true })
      return interaction.reply(createConfirmation({
        guildId: interaction.guild.id,
        actorId: interaction.user.id,
        kind: 'undoBlueprint',
        payload: { ...undo.payload, undoId: undo.id, undoAction: undo.action },
        title: 'Desfazer a última operação?',
        description: undo.action === 'serverReset'
          ? `Será tentado RECRIAR a estrutura anterior (${undo.payload.snapshot?.length || 0} canais/categorias) a partir do snapshot guardado.`
          : `Serão removidos apenas os ${undo.payload.items.length} itens criados pelo teu último plano confirmado.`,
      }))
    }

    if (commandName === 'server-reset') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem usar o `/server-reset`.', ephemeral: true })
      }
      const manter = interaction.options.getString('manter') || ''
      const total = interaction.guild.channels.cache.size
      const manterLista = manter ? ` (a manter: \`${manter}\`)` : ''
      return interaction.reply(createConfirmation({
        guildId: interaction.guild.id,
        actorId: interaction.user.id,
        kind: 'resetBlueprint',
        payload: { manter },
        title: '🔴 APAGAR TODOS OS CANAIS DO SERVIDOR?',
        description: `⚠️ **IRREVERSÍVEL no Discord** (mensagens e permissões específicas perdem-se).\n\nSerão apagados **${total}** canais/categorias${manterLista}.\n\nSerá guardado um snapshot para poder **recriar** a estrutura com \`/server-undo-last\` (sem histórico).\n\nPrefere guardar primeiro: tira um print da lista atual de canais antes de confirmar.`,
      }))
    }

    if (commandName === 'server-reset-roles') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem apagar cargos.', ephemeral: true })
      }
      const manter = interaction.options.getString('manter') || ''
      const manterSet = new Set(manter.split(',').map((n) => n.trim().toLowerCase()).filter(Boolean))
      const botHighest = interaction.guild.members.me?.roles?.highest?.position ?? 1
      const deletable = [...interaction.guild.roles.cache.values()]
        .filter((r) => !r.managed)
        .filter((r) => r.id !== interaction.guild.id)
        .filter((r) => r.name !== '@everyone')
        .filter((r) => !manterSet.has(r.name.toLowerCase()))
        .filter((r) => r.position < botHighest)
      if (!deletable.length) {
        return interaction.reply({ content: '❌ Não há cargos apagáveis (todos são geridos ou estão na lista de `manter`).', ephemeral: true })
      }
      const preview = deletable.slice(0, 12).map((r) => r.name).join(', ') + (deletable.length > 12 ? `…(+${deletable.length - 12} mais)` : '')
      return interaction.reply(createConfirmation({
        guildId: interaction.guild.id,
        actorId: interaction.user.id,
        kind: 'resetRoles',
        payload: { manter },
        title: '🔴 APAGAR TODOS OS CARGOS DO SERVIDOR?',
        description:
          `⚠️ **IRREVERSÍVEL**: os cargos apagados não podem ser restaurados pelo bot.\n\n` +
          `Serão apagados **${deletable.length}** cargos${manter ? ` (a manter: \`${manter}\`)` : ''}.\n\n` +
          `Primeiros da lista:\n${preview}\n\n` +
          `Cargos geridos por bots/boosts e cargos acima do cargo do bot são ignorados automaticamente.`,
      }))
    }

    if (commandName === 'server-export') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem exportar a estrutura.', ephemeral: true })
      }
      await interaction.deferReply({ ephemeral: true })
      try {
        const plan = await captureServerStructure(interaction.guild)
        const id = `snap_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
        Database.saveServerSnapshot({
          id,
          name: `${interaction.guild.name} (cópia)`,
          sourceId: interaction.guild.id,
          sourceName: interaction.guild.name,
          capturedBy: interaction.user.id,
          data: JSON.stringify(plan),
        })
        const file = new AttachmentBuilder(Buffer.from(JSON.stringify(plan, null, 2), 'utf8'), { name: `${id}.json` })
        return interaction.editReply({
          content: `✅ Snapshot **\`${id}\`** guardado. Podes aplicar esta cópia noutro servidor com \`/servidor desenhar referencia:${id} copiar:true\`.\n\nTambém podes partilhar o ficheiro e usar \`/servidor importar\`.`,
          files: [file],
        })
      } catch (err) {
        console.error('[server-export]', err)
        return interaction.editReply(`Não consegui exportar: ${err.message}`)
      }
    }

    if (commandName === 'server-import') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem importar snapshots.', ephemeral: true })
      }
      await interaction.deferReply({ ephemeral: true })
      const attachment = interaction.options.getAttachment('arquivo')
      try {
        if (!attachment || attachment.size > 2 * 1024 * 1024) throw new Error('O snapshot tem de ter no máximo 2 MB.')
        const { body } = await downloadSafeHttpsBuffer(attachment.url, {
          maxBytes: 2 * 1024 * 1024,
          timeoutMs: 10_000,
          allowedHosts: ['cdn.discordapp.com', 'media.discordapp.net'],
        })
        const plan = buildCloneBlueprintFromSnapshot(JSON.parse(body.toString('utf8')))
        if (!plan) throw new Error('O ficheiro não é um snapshot de servidor válido (faltam categorias/canais).')
        const id = `snap_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
        Database.saveServerSnapshot({
          id,
          name: `${plan.sourceName || 'Importado'} (importado)`,
          sourceId: plan.sourceId || 'importado',
          sourceName: plan.sourceName || 'Servidor importado',
          capturedBy: interaction.user.id,
          data: JSON.stringify(plan),
        })
        return interaction.editReply({
          content:
            `✅ Snapshot **\`${id}\`** importado (\`${plan.sourceName}\`).\n` +
            `**Cargos:** ${plan.roles.length} • **Categorias:** ${plan.categories.length} • **Canais:** ${plan.topChannels.length + plan.categories.reduce((t, c) => t + c.channels.length, 0)}\n\n` +
            `Para copiar para este servidor: \`/servidor desenhar referencia:${id} copiar:true\`.`,
        })
      } catch (err) {
        console.error('[server-import]', err)
        return interaction.editReply(`Não consegui importar: ${err.message}`)
      }
    }

    if (commandName === 'jogos-gratis') {
      await interaction.deferReply({ ephemeral: true })
      try {
        const games = await fetchEpicFreeGames()
        const combined = [...games.filter((g) => g.type === 'now'), ...games.filter((g) => g.type === 'soon')]
        return interaction.editReply({ embeds: [buildFreeGamesListEmbed(combined)] })
      } catch (err) {
        console.error('[jogos-gratis]', err.message)
        return interaction.editReply(`Não consegui consultar os jogos grátis: ${err.message}`)
      }
    }

    if (commandName === 'giveaway') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: 'Precisas da permissão **Gerir servidor** para criar um giveaway.', ephemeral: true })
      }
      const targetChannel = findGiveawaysChannel(interaction.guild) || interaction.channel
      if (!targetChannel?.isTextBased?.()) {
        return interaction.reply({ content: '❌ Não encontrei um canal de texto para lançar o giveaway.', ephemeral: true })
      }
      const activeCount = Database.listActiveGiveaways(interaction.guild.id).length
      return interaction.reply(buildGiveawayHub({ guild: interaction.guild, targetChannel, activeCount }))
    }

    if (commandName === 'giveaway-list') {
      const items = Database.listAllGiveaways(interaction.guild.id)
      if (!items.length) return interaction.reply({ content: '📭 Ainda não há giveaways neste servidor.', ephemeral: true })
      const lines = items.map((g) => {
        const state = g.ended ? '🔒 encerrado' : `⏳ até <t:${Math.floor(g.ends_at / 1000)}:R>`
        return `• **${g.prize}** (id: \`${g.id}\`) — ${state}` + (g.ended_by && g.ended_by !== 'auto' ? ` · por <@${g.ended_by}>` : '')
      })
      return interaction.reply({ content: `🎁 **Giveaways de ${interaction.guild.name}** (últimos 20):\n\n${lines.join('\n')}`, ephemeral: true })
    }

    if (commandName === 'giveaway-end') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: 'Apenas o dono ou administradores podem encerrar giveaways por comando.', ephemeral: true })
      }
      if (!interaction.options.getBoolean('confirmar', true)) {
        return interaction.reply({ content: 'O giveaway continua ativo. Executa novamente com `confirmar:true` para encerrar.', ephemeral: true })
      }
      const id = interaction.options.getString('id', true)
      const giveaway = Database.getGiveaway(id)
      if (!giveaway) return interaction.reply({ content: `❌ Giveaway \`${id}\` não encontrado.`, ephemeral: true })
      if (giveaway.guild_id !== interaction.guild.id) return interaction.reply({ content: '❌ Esse giveaway não pertence a este servidor.', ephemeral: true })
      const winners = await endGiveaway(interaction.guild, giveaway, interaction.user.id)
      return interaction.reply({
        content: winners?.length ? `🔒 Giveaway encerrado! Ganhador(es): ${winners.map((w) => `<@${w}>`).join(' ')}` : '🔒 Giveaway encerrado — sem participantes.',
        ephemeral: true,
      })
    }

    if (commandName === 'lfg') {
      const jogo = interaction.options.getString('jogo')
      if (!LFG_CONFIG[jogo]) {
        return interaction.reply({ content: '❌ Jogo não suportado para o formulário de equipa.', ephemeral: true })
      }
      const config = LFG_CONFIG[jogo]
      return interaction.reply({
        content: `${config.emoji} **Centro de equipa · ${jogo}**\n\nO Nodi vai pedir ${config.fields.length} detalhes e publicar uma procura de equipa neste servidor. Revê a informação antes de continuares.`,
        components: [new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`hub_lfg_create:${encodeURIComponent(jogo)}`).setLabel('Preencher procura').setEmoji(config.emoji).setStyle(ButtonStyle.Primary),
        )],
        ephemeral: true,
      })
    }

    if (commandName === 'rank') {
      const targetUser = interaction.options.getUser('membro') || interaction.user
      const member = interaction.guild.members.cache.get(targetUser.id)
      const rankEmbed = buildRankEmbed({ guild: interaction.guild, targetUser, member })
      return interaction.reply({ embeds: [rankEmbed] })
    }

    if (commandName === 'leaderboard') {
      const lbEmbed = buildLeaderboardEmbed(interaction.guild)
      return interaction.reply({ embeds: [lbEmbed] })
    }

    if (commandName === 'tickets-setup') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
        return interaction.reply({ content: '❌ Precisas de permissão para gerir canais para publicar o painel de tickets.', ephemeral: true })
      }
      if (!botHasPermission(interaction.guild, PermissionsBitField.Flags.SendMessages | PermissionsBitField.Flags.EmbedLinks, interaction.channel)) {
        return interaction.reply({ content: 'O bot precisa de permissão para enviar mensagens e embeds neste canal.', ephemeral: true })
      }
      const panel = buildTicketPanelPayload(interaction.guild)
      await interaction.channel.send(panel)
      return interaction.reply({ content: '✅ Painel de tickets com Menu de Seleção publicado com sucesso!', ephemeral: true })
    }

    if (commandName === 'paineis-atualizar') {
      try {
        const result = await refreshPanelInChannel(interaction.guild, interaction.channel)
        if (!result.ok) return interaction.reply({ content: `Não consegui atualizar o painel: ${result.reason}`, ephemeral: true })
        const action = result.action === 'updated' ? 'atualizado no lugar' : 'publicado neste canal'
        return interaction.reply({ content: `✨ Painel de ${result.type} ${action}.`, ephemeral: true })
      } catch (error) {
        console.error('[paineis-atualizar]', error?.code || 'panel_refresh_error')
        return interaction.reply({ content: 'Não consegui atualizar o painel. Confirma se tenho acesso ao histórico e permissão para enviar mensagens e embeds neste canal.', ephemeral: true })
      }
    }

    if (commandName === 'levelroles-config') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        return interaction.reply({ content: '❌ Precisas de permissão de Gerir Cargos para configurar recompensas de nível.', ephemeral: true })
      }
      const nivel = interaction.options.getInteger('nivel')
      const cargo = interaction.options.getRole('cargo')
      const limpar = interaction.options.getBoolean('limpar')

      if (limpar) {
        Database.clearLevelRole(interaction.guild.id, nivel)
        return interaction.reply({ content: `🗑️ Recompensa de cargo para o **Nível ${nivel}** removida.`, ephemeral: true })
      }

      if (!cargo) {
        return interaction.reply({ content: '❌ Indica um cargo a atribuir (ou usa a opção `limpar`).', ephemeral: true })
      }
      if (!botHasPermission(interaction.guild, PermissionsBitField.Flags.ManageRoles) || !canBotManageRole(interaction.guild, cargo)) {
        return interaction.reply({ content: 'O cargo do bot precisa de estar acima do cargo escolhido e ter permissão para gerir cargos.', ephemeral: true })
      }

      Database.setLevelRole(interaction.guild.id, nivel, cargo.id)
      return interaction.reply({
        content: `✅ Membros que atingirem o **Nível ${nivel}** receberão automaticamente o cargo <@&${cargo.id}>!`,
        ephemeral: true,
      })
    }

    if (commandName === 'ticket') {
      return handleTicketCreateSelect({
        ...interaction,
        values: ['suporte'],
      })
    }

    if (commandName === 'ia') {
      const prompt = interaction.options.getString('mensagem')
      const isAdmin = isAuthorizedMaster(interaction.member, interaction.guild)

      const actionPlan = planAiAdministrativeAction(prompt, { isAdmin })
      if (actionPlan?.denied) {
        return interaction.reply({ content: '🔒 Esta ação exige permissões administrativas neste servidor.', ephemeral: true })
      }
      if (actionPlan) {
        return interaction.reply({
          ...createConfirmation({
            guildId: interaction.guild.id,
            actorId: interaction.user.id,
            kind: 'aiAction',
            payload: { ...actionPlan, destructive: actionPlan.destructive === true },
            title: 'O Noddy percebeu o teu pedido',
            description: `**Ação preparada:** ${actionPlan.label}\n\nNada foi alterado. Confirma apenas depois de verificares o alvo e o efeito no servidor.`,
          }),
          ephemeral: true,
        })
      }

      if (isExplicitServerBuildRequest(prompt)) {
        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
          return interaction.reply({ content: 'Para desenhar e aplicar uma estrutura de servidor, precisas de Administrador. Posso continuar a responder a perguntas normais sem essa permissão.', ephemeral: true })
        }
        await interaction.deferReply({ ephemeral: true })
        try {
          const blueprint = await buildBlueprint(interaction.guild, prompt)
          const itemCount = blueprint.roles.length + blueprint.categories.length + blueprint.categories.reduce((total, category) => total + category.channels.length, 0)
          if (!itemCount) return interaction.editReply('Não consegui criar um plano suficiente a partir desse pedido. Diz-me que categorias, canais e cargos queres incluir.')
          return interaction.editReply(createConfirmation({
            guildId: interaction.guild.id,
            actorId: interaction.user.id,
            kind: 'blueprint',
            payload: { blueprint },
            title: 'Pré-visualização do teu servidor',
            description: `${blueprint.summary}\n\n**Cargos:** ${blueprint.roles.map((role) => role.name).join(', ') || 'nenhum'}\n**Categorias:** ${blueprint.categories.map((category) => `${category.name} (${category.channels.length} canais)`).join(', ')}\n\nSerão criados até **${itemCount} elementos**. Nada existente será apagado. Revê o plano e escolhe se queres aplicá-lo.`,
          }))
        } catch (error) {
          console.error('[IA server blueprint]', error?.code || 'blueprint_error')
          return interaction.editReply('Não consegui preparar o plano. Verifica se a integração de IA está configurada e tenta novamente com uma descrição mais detalhada.')
        }
      }

      await interaction.deferReply()

      try {
        const reply = await processAiMessage({
          prompt,
          guild: interaction.guild,
          channel: interaction.channel,
          author: interaction.user,
          isAdmin,
        })

        if (reply.length <= 2000) {
          await interaction.editReply({ content: reply })
        } else {
          await interaction.editReply({ content: reply.substring(0, 1990) + '...' })
        }
      } catch (err) {
        console.error('[IA] Erro no comando /ia:', err)
        await interaction.editReply({ content: '❌ Ocorreu um erro ao processar o teu pedido de IA.' })
      }
    }

    if (commandName === 'entrar') {
      const res = await VoiceManager.joinUserChannel(interaction.member, interaction.channel, handleVoiceSpeechDetected, canTranscribeVoice)
      if (res.success) MusicManager.registerPlayer(interaction.guild.id, getAudioPlayer(interaction.guild.id))
      await interaction.reply({ content: res.message })
    }

    if (commandName === 'sair') {
      const res = VoiceManager.leaveChannel(interaction.guild.id)
      MusicManager.reset(interaction.guild.id)
      await interaction.reply({ content: res.message })
    }

    if (commandName === 'roles-setup') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
        return interaction.reply({ content: '❌ Apenas admins podem usar este comando.', ephemeral: true })
      }
      if (!botHasPermission(interaction.guild, PermissionsBitField.Flags.SendMessages | PermissionsBitField.Flags.EmbedLinks, interaction.channel)) {
        return interaction.reply({ content: 'O bot precisa de permissão para enviar mensagens e embeds neste canal.', ephemeral: true })
      }
      try {
        await interaction.deferReply({ ephemeral: true })
        const payload = buildSelfRolesPayload()
        await interaction.channel.send({ embeds: payload.embeds, components: payload.components })
        return interaction.editReply({ content: '✅ Menus de self-roles publicados neste canal.', ephemeral: true })
      } catch (err) {
        console.error('[SelfRoles] Falha ao publicar:', err)
        return interaction.editReply({ content: `❌ Falha ao publicar: ${err.message}` })
      }
    }

    if (commandName === 'roles-config') {
      return handleRolesConfig(interaction)
    }

    if (commandName === 'achievements') {
      const targetUser = interaction.options.getUser('membro') || interaction.user
      const unlocked = Database.getUserAchievements(interaction.guild.id, targetUser.id)
      return interaction.reply({ embeds: [buildUserAchievementsEmbed(interaction.guild, targetUser, unlocked)], components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('achievements_nav:mine').setLabel('As minhas').setEmoji('🏅').setStyle(ButtonStyle.Primary).setDisabled(targetUser.id === interaction.user.id),
        new ButtonBuilder().setCustomId('achievements_nav:catalog').setLabel('Catálogo').setEmoji('🏆').setStyle(ButtonStyle.Secondary)
      )] })
    }

    if (commandName === 'achievements-list') {
      return interaction.reply({ embeds: [buildAchievementsListEmbed(interaction.guild)], components: [new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('achievements_nav:mine').setLabel('As minhas').setEmoji('🏅').setStyle(ButtonStyle.Secondary),
        new ButtonBuilder().setCustomId('achievements_nav:catalog').setLabel('Catálogo').setEmoji('🏆').setStyle(ButtonStyle.Primary).setDisabled(true)
      )] })
    }

    if (commandName === 'achievements-create') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: '❌ Apenas admins podem criar conquistas.', ephemeral: true })
      }
      const name = interaction.options.getString('nome', true)
      const triggerType = interaction.options.getString('gatilho', true)
      const triggerValue = interaction.options.getInteger('valor', true)
      const desc = interaction.options.getString('descricao') || null
      const rarity = interaction.options.getString('raridade') || getRarityFromValue(triggerValue)
      createAchievementRecord({ guildId: interaction.guild.id, name, description: desc, rarity, triggerType, triggerValue })
      return interaction.reply({ content: `✅ **${name}** foi adicionada. Desbloqueia quando um membro cumprir: ${triggerType} × ${triggerValue}.`, ephemeral: true })
    }

    if (commandName === 'patchnotes-setup') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: '❌ Apenas admins podem configurar patch notes.', ephemeral: true })
      }
      return handlePatchNotesSetup(interaction)
    }

    if (commandName === 'mevent') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
        return interaction.reply({ content: '❌ Apenas staff (com gestão de membros) pode registar eventos.', ephemeral: true })
      }
      const user = interaction.options.getUser('user')
      const tipo = interaction.options.getString('tipo')
      const resumo = interaction.options.getString('resumo')
      const acao = interaction.options.getString('acao')
      const confianca = interaction.options.getNumber('confianca') ?? 0.7

      const result = ModerationMemory.record({
        guildId: interaction.guild.id,
        userId: user.id,
        eventType: tipo,
        summary: resumo,
        action: acao,
        confidence: confianca,
        moderatorId: interaction.user.id,
        source: `canal #${interaction.channel.name}`,
        facts: { via: 'mevent', channelId: interaction.channel.id },
        reason: 'Evento registado manualmente pela staff',
      })
      return interaction.reply({
        content: result.registered
          ? `✅ Memória registada para <@${user.id}> (evento \`${result.eventType}\`, confiança \`${result.confidence}\`).`
          : `⚠️ ${result.message}`,
        ephemeral: true,
      })
    }

    if (commandName === 'mhistory') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) {
        return interaction.reply({ content: '❌ Apenas staff pode consultar o histórico de memória.', ephemeral: true })
      }
      const user = interaction.options.getUser('user')
      const history = ModerationMemory.retrieve({ guildId: interaction.guild.id, userId: user.id })

      if (history.count === 0) {
        return interaction.reply({ content: `🗂️ Sem memória registada para <@${user.id}> nesta guild.`, ephemeral: true })
      }

      const lines = history.events.map((e) => {
        const date = new Date(e.timestamp).toISOString()
        return [
          `• \`#${e.memoryId}\` [${e.type}] **${e.confidence}**`,
          `  📅 ${date}`,
          `  📝 ${e.summary}`,
          e.action ? `  ⚙️ Ação: ${e.action}` : null,
          e.source ? `  🔗 Fonte: ${e.source}` : null,
        ].filter(Boolean).join('\n')
      })

      const embed = new EmbedBuilder()
        .setColor('#8B5CF6')
        .setTitle(`🧠 Histórico de Memória — ${user.username}`)
        .setDescription(lines.join('\n\n').substring(0, 4000))
        .setFooter({ text: `Total: ${history.count} evento(s) nesta guild` })
        .setTimestamp()

      return interaction.reply({ embeds: [embed], ephemeral: true })
    }

    if (commandName === 'mforget') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
        return interaction.reply({ content: '❌ Apenas admins podem apagar dados de memória.', ephemeral: true })
      }
      if (!interaction.options.getBoolean('confirmar', true)) {
        return interaction.reply({ content: 'Nenhum dado foi apagado. Executa novamente com `confirmar:true` para confirmar.', ephemeral: true })
      }
      const user = interaction.options.getUser('user')
      const motivo = interaction.options.getString('motivo') || 'Pedido do administrador'

      const result = ModerationMemory.forget({
        guildId: interaction.guild.id,
        userId: user.id,
        actorId: interaction.user.id,
        reason: motivo,
      })
      return interaction.reply({
        content: `🗑️ Removidos **${result.deleted}** registo(s) de memória de <@${user.id}> nesta guild.`,
        ephemeral: true,
      })
    }

    if (commandName === 'staff-setup') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem configurar a categoria STAFF.', ephemeral: true })
      }
      await interaction.deferReply()
      const result = await setupStaffCategory(interaction.guild)
      return interaction.editReply({ embeds: [buildStaffSetupEmbed(result, interaction.guild)] })
    }

    if (commandName === 'evento-create') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: '❌ Apenas a staff pode criar eventos/torneios.', ephemeral: true })
      }
      const jogo = interaction.options.getString('jogo')
      const nome = interaction.options.getString('nome')
      const data = interaction.options.getString('data')
      const premios = interaction.options.getString('premios')
      const vagas = interaction.options.getInteger('vagas') || 0
      const descricao = interaction.options.getString('descricao')
      const canal = interaction.options.getChannel('canal')

      const eventId = `evt_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
      Database.createEvent({
        id: eventId,
        guildId: interaction.guild.id,
        game: jogo,
        name: nome,
        description: descricao,
        dateText: data,
        prize: premios,
        slots: vagas,
        channelId: canal?.id || null,
        actorId: interaction.user.id,
      })

      const payload = buildEventoPayload(interaction.guild, { game: jogo, name: nome, description: descricao, dateText: data, prize: premios, slots: vagas })

      const targetChannel = canal || (await buildEventChannel(interaction.guild, jogo)) || interaction.channel
      await targetChannel.send(payload)

      return interaction.reply({
        content: `✅ Evento **${nome}** criado e publicado em ${targetChannel}! Fica na BD como \`${eventId}\`.`,
        ephemeral: true,
      })
    }

    if (commandName === 'cc-anuncio') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: '❌ Apenas a staff pode publicar divulgações de conteúdo.', ephemeral: true })
      }
      const plataforma = interaction.options.getString('plataforma')
      const titulo = interaction.options.getString('titulo')
      const descricao = interaction.options.getString('descricao')
      const result = await sendContentCreatorPost(interaction.guild, { platform: plataforma, title: titulo, description: descricao })
      if (!result.success) return interaction.reply({ content: result.message, ephemeral: true })
      return interaction.reply({ content: result.message, ephemeral: true })
    }

    if (commandName === 'parcerias-setup') {
      if (!canUseStructuralCommands(interaction.member)) {
        return interaction.reply({ content: '❌ Apenas membros com a permissão de **Administrador** podem configurar as parcerias.', ephemeral: true })
      }
      const panel = new EmbedBuilder()
        .setColor('#8B5CF6')
        .setAuthor({ name: `${interaction.guild.name}  /  CREATOR NETWORK`, iconURL: interaction.guild.iconURL({ size: 128 }) || undefined })
        .setTitle('Vamos criar algo em conjunto?')
        .setDescription('Apresenta a tua proposta à equipa. Todas as parcerias são revistas antes de qualquer divulgação.')
        .addFields(
          { name: '01  ·  ABRE UM PEDIDO', value: 'Carrega no botão e escolhe a categoria **Parceria**.', inline: true },
          { name: '02  ·  CONTA-NOS A IDEIA', value: 'Inclui a tua comunidade, conteúdo ou evento e o que propões.', inline: true },
          { name: '03  ·  A EQUIPA REVÊ', value: 'Respondemos no ticket privado. A divulgação só é publicada depois de aprovada.', inline: true }
        )
        .setFooter({ text: 'XPK  •  Propostas tratadas em privado' })
        .setTimestamp()
      const row = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId('ticket_btn_parceria').setLabel('Abrir Ticket de Parceria').setEmoji('🤝').setStyle(ButtonStyle.Secondary)
      )
      await interaction.channel.send({ embeds: [panel], components: [row] })
      return interaction.reply({ content: '✅ Painel de parcerias publicado! Os pedidos passam a ser feitos via ticket, com aprovação da staff.', ephemeral: true })
    }

    if (commandName === 'parcerias-rever') {
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: '❌ Apenas a staff pode rever parcerias.', ephemeral: true })
      }
      const pending = Database.listPartnerships(interaction.guild.id, 'pending')
      if (pending.length === 0) {
        return interaction.reply({ content: '✅ Não há pedidos de parceria pendentes.', ephemeral: true })
      }
      for (const partnership of pending.slice(0, 10)) {
        const embed = buildPartnershipApprovalEmbed(partnership, interaction.guild)
        const row = new ActionRowBuilder().addComponents(
          new ButtonBuilder().setCustomId(`par_approve_${partnership.id}`).setLabel('Aprovar').setEmoji('✅').setStyle(ButtonStyle.Success),
          new ButtonBuilder().setCustomId(`par_reject_${partnership.id}`).setLabel('Rejeitar').setEmoji('❌').setStyle(ButtonStyle.Danger)
        )
        await interaction.channel.send({ embeds: [embed], components: [row] })
      }
      return interaction.reply({ content: `📋 ${pending.length} pedido(s) de parceria pendente(s) publicados para análise.`, ephemeral: true })
    }
  }

  // Menus de Seleção (Self-Roles e Tickets)
  if (interaction.isStringSelectMenu()) {
    if (interaction.customId === 'ticket_create_select') {
      return handleTicketCreateSelect(interaction)
    }
    if (interaction.customId.startsWith('selfrole_')) {
      return handleSelfRoleSelect(interaction)
    }
  }

  // Modais LFG por jogo (Parte 5/5)
  if (interaction.isModalSubmit() && interaction.customId.startsWith('lfg_modal_')) {
    return handleLfgModalSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId.startsWith('lfg_code_modal_')) {
    return handleLfgCodeModalSubmit(interaction)
  }

  if (interaction.isModalSubmit() && interaction.customId === 'hub_giveaway_create_modal') {
    const respondInHub = (payload) => interaction.isFromMessage?.() ? interaction.update(payload) : interaction.reply(payload)
    if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) {
      return respondInHub(buildGiveawayStatusHub({ guild: interaction.guild, title: 'Sem permissão', description: 'Precisas da permissão **Gerir servidor** para criar um giveaway.' }))
    }
    const prize = interaction.fields.getTextInputValue('prize').trim()
    const durationKey = interaction.fields.getTextInputValue('duration').trim().toLowerCase()
    const winners = Number(interaction.fields.getTextInputValue('winners').trim())
    const requirement = interaction.fields.getTextInputValue('requirement').trim() || null
    const targetChannel = findGiveawaysChannel(interaction.guild) || interaction.channel
    if (!GIVEAWAY_DURATIONS[durationKey]) {
      return respondInHub(buildGiveawayStatusHub({ guild: interaction.guild, title: 'Duração inválida', description: 'Usa `1h`, `6h`, `12h`, `1d`, `2d`, `3d` ou `7d`.' }))
    }
    if (!Number.isInteger(winners) || winners < 1 || winners > 25) {
      return respondInHub(buildGiveawayStatusHub({ guild: interaction.guild, title: 'Número inválido', description: 'Escolhe entre 1 e 25 vencedores.' }))
    }
    if (!targetChannel?.isTextBased?.() || !interaction.guild.members.me?.permissionsIn(targetChannel).has(PermissionsBitField.Flags.SendMessages | PermissionsBitField.Flags.EmbedLinks)) {
      return respondInHub(buildGiveawayStatusHub({ guild: interaction.guild, title: 'Canal indisponível', description: 'Não consigo publicar no canal configurado. Confirma as permissões do Noddy.' }))
    }
    try {
      const gw = await startGiveaway({ guild: interaction.guild, channel: targetChannel, createdBy: interaction.user, prize, durationKey, winners, requirement })
      return respondInHub(buildGiveawayStatusHub({ guild: interaction.guild, title: 'Giveaway publicado', description: `🎁 **${gw.prize}** foi publicado em ${targetChannel}. O temporizador e as inscrições já estão ativos.`, success: true }))
    } catch (err) {
      console.error('[giveaway hub]', err.message)
      return respondInHub(buildGiveawayStatusHub({ guild: interaction.guild, title: 'Não consegui publicar', description: err.message }))
    }
  }

  // Cliques em Botões de Ação
  if (interaction.isButton()) {
    const { customId } = interaction

    if (customId.startsWith('hub_lfg_create:')) {
      const game = decodeURIComponent(customId.slice('hub_lfg_create:'.length))
      const modal = buildLfgModal(game, interaction)
      if (!modal) return interaction.reply({ content: '❌ Não foi possível abrir o formulário desta equipa.', ephemeral: true })
      return interaction.showModal(modal)
    }

    if (customId === 'hub_giveaway_create') {
      if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: 'Precisas da permissão **Gerir servidor** para criar um giveaway.', ephemeral: true })
      }
      return interaction.showModal(buildGiveawayModal())
    }

    if (customId === 'hub_giveaway_list') {
      const items = Database.listActiveGiveaways(interaction.guild.id)
      return interaction.update(buildGiveawayListHub({ guild: interaction.guild, items }))
    }

    if (customId === 'hub_giveaway_home') {
      const targetChannel = findGiveawaysChannel(interaction.guild) || interaction.channel
      const activeCount = Database.listActiveGiveaways(interaction.guild.id).length
      return interaction.update(buildGiveawayHub({ guild: interaction.guild, targetChannel, activeCount }))
    }

    if (customId.startsWith('cancel:')) {
      return interaction.update({ content: 'Ação cancelada.', embeds: [], components: [] })
    }

    if (customId.startsWith('confirm:')) {
      const pending = takeConfirmation(customId.slice('confirm:'.length), interaction.user.id)
      if (!pending || pending.guild_id !== interaction.guild.id) {
        return interaction.update({ content: 'Confirmação expirada ou inválida.', embeds: [], components: [] })
      }
      if (pending.kind === 'aiAction') {
        if (!interaction.memberPermissions?.has(PermissionsBitField.Flags.Administrator)) {
          return interaction.update({ content: '🔒 Já não tens permissão para aplicar esta ação.', embeds: [], components: [] })
        }
        const result = await executeConfirmedAiAction(pending.payload, {
          guild: interaction.guild,
          channel: interaction.channel,
          isAdmin: true,
        })
        return interaction.update({ content: result.message || (result.success ? 'Ação concluída.' : 'Não consegui aplicar a ação.'), embeds: [], components: [] })
      }
      if (pending.kind === 'resetBlueprint') {
        try {
          const result = await snapshotAndReset(interaction.guild, pending.payload?.manter || '')
          Database.saveUndo({
            guildId: interaction.guild.id,
            actorId: interaction.user.id,
            action: 'serverReset',
            payload: { snapshot: result.snapshot },
          })
          return interaction.update({
            content:
              `✅ **Reset efetuado.**\n` +
              `🗑️ Apagados: ${result.deleted.length}\n` +
              `📌 Mantidos: ${result.kept.join(', ') || 'nenhum'}\n` +
              `⚠️ Falhas: ${result.failed.join('; ') || 'nenhuma'}\n\n` +
              `Agora usa \`/servidor desenhar\` para criar a nova estrutura. Se algo correr mal, \`/servidor desfazer\` tenta recriar os canais (sem histórico).`,
            embeds: [],
            components: [],
          })
        } catch (err) {
          console.error('[server-reset apply]', err)
          return interaction.update({ content: `❌ Falha ao aplicar o reset: ${err.message}`, embeds: [], components: [] })
        }
      }
      if (pending.kind === 'blueprint') {
        try {
          const isClone = Boolean(pending.payload.blueprint?.sourceId)
          const created = isClone
            ? await applyCloneBlueprint(interaction.guild, pending.payload.blueprint, interaction.user.tag)
            : await applyBlueprint(interaction.guild, pending.payload.blueprint, interaction.user.tag)
          const autoSetup = await autoSetupCreatedChannels(interaction.guild, created).catch(() => [])
          const configured = pending.payload.ownerBuild
            ? await configureOwnerManagedServer(interaction.guild).catch(() => 0)
            : 0
          Database.saveUndo({ guildId: interaction.guild.id, actorId: interaction.user.id, action: 'blueprint', payload: { items: created } })
          const setupNote = autoSetup.length
            ? `\n\n⚙️ **Auto-setup aplicado em:** ${autoSetup.map((s) => `${s.name} (${s.action})`).join(', ')}`
            : ''
          return interaction.update({
            content: isClone
              ? `✅ Cópia do servidor aplicada e guardada para reverter com /server-undo-last (${created.length} itens criados).${setupNote}`
              : pending.payload.ownerBuild
                ? `✅ Servidor construído: ${created.length} itens criados, ${configured} ligações automáticas configuradas e módulos essenciais preparados. Usa /servidor desfazer se precisares de reverter os itens criados.${setupNote}`
                : `Plano aplicado. Usa /server-undo-last para reverter este plano.${setupNote}`,
            embeds: [],
            components: [],
          })
        } catch (err) {
          console.error('[Blueprint apply]', err)
          return interaction.update({ content: `Falha ao aplicar o plano: ${err.message}`, embeds: [], components: [] })
        }
      }
      if (pending.kind === 'resetRoles') {
        try {
          const manterSet = new Set((pending.payload?.manter || '').split(',').map((n) => n.trim().toLowerCase()).filter(Boolean))
          const botHighest = interaction.guild.members.me?.roles?.highest?.position ?? 1
          const deletable = [...interaction.guild.roles.cache.values()]
            .filter((r) => !r.managed)
            .filter((r) => r.id !== interaction.guild.id)
            .filter((r) => r.name !== '@everyone')
            .filter((r) => !manterSet.has(r.name.toLowerCase()))
            .filter((r) => r.position < botHighest)
          const removed = []
          const failed = []
          for (const role of deletable) {
            try {
              await role.delete(`Reset de cargos confirmado por ${interaction.user.tag}`)
              removed.push(role.name)
            } catch {
              failed.push(role.name)
            }
          }
          return interaction.update({
            content:
              `✅ **Reset de cargos efetuado.**\n` +
              `🗑️ Apagados: ${removed.length}\n` +
              `⚠️ Falhas: ${failed.join(', ') || 'nenhuma'}\n\n` +
              `⚠️ Esta ação é **irreversível** — os cargos apagados não podem ser restaurados pelo bot.`,
            embeds: [],
            components: [],
          })
        } catch (err) {
          console.error('[reset-roles apply]', err)
          return interaction.update({ content: `❌ Falha ao apagar cargos: ${err.message}`, embeds: [], components: [] })
        }
      }
      if (pending.kind === 'undoBlueprint') {
        // Caso de reset: recriar a estrutura a partir do snapshot guardado.
        if (pending.payload?.undoAction === 'serverReset' && Array.isArray(pending.payload?.snapshot)) {
          const recreated = []
          const failed = []
          const recreatedItems = []
          for (const snap of pending.payload.snapshot) {
            try {
              const parent =
                snap.parentId && interaction.guild.channels.cache.get(snap.parentId)
                  ? snap.parentId
                  : undefined
              const newChannel = await interaction.guild.channels.create({
                name: snap.name,
                type: snap.type,
                parent,
                topic: snap.topic || undefined,
                permissionOverwrites: (snap.permissionOverwrites || []).map((o) => ({
                  id: o.id,
                  allow: o.allow,
                  deny: o.deny,
                  type: o.type,
                })),
              }).catch(() => null)
              if (newChannel) {
                recreated.push(snap.name)
                recreatedItems.push({ id: newChannel.id, kind: 'channel', label: `canal ${newChannel.name}` })
              } else {
                failed.push(snap.name)
              }
            } catch {
              failed.push(snap.name)
            }
          }
          await autoSetupCreatedChannels(interaction.guild, recreatedItems).catch(() => [])
          Database.removeUndo(pending.payload.undoId)
          return interaction.update({ content: `🔄 Recriados ${recreated.length} canais/categorias.${failed.length ? ` Falhas: ${failed.join(', ')}.` : ''}`, embeds: [], components: [] })
        }

        const items = Array.isArray(pending.payload?.items) ? [...pending.payload.items].reverse() : []
        if (!items.length) {
          Database.removeUndo(pending.payload.undoId)
          return interaction.update({ content: 'Não havia itens para reverter.', embeds: [], components: [] })
        }
        const removed = []
        const failed = []
        for (const item of items) {
          try {
            if (item.kind === 'role') {
              const role = interaction.guild.roles.cache.get(item.id)
              if (role) await role.delete(`Reversão confirmada por ${interaction.user.tag}`)
            } else {
              const channel = interaction.guild.channels.cache.get(item.id)
              if (channel) await channel.delete(`Reversão confirmada por ${interaction.user.tag}`)
            }
            removed.push(item.label)
          } catch {
            failed.push(item.label)
          }
        }
        Database.removeUndo(pending.payload.undoId)
        const removedLabel = removed.length ? (removed.join(', ').length > 1500 ? `${removed.slice(0, 40).join(', ')}… (+${removed.length - 40} mais)` : removed.join(', ')) : 'nada'
        const failedLabel = failed.length ? (failed.join(', ').length > 800 ? `${failed.slice(0, 10).join(', ')}… (+${failed.length - 10})` : failed.join(', ')) : ''
        return interaction.update({ content: `Reversão concluída. Removido: ${removedLabel}.${failedLabel ? ` Não removido: ${failedLabel}.` : ''}`, embeds: [], components: [] })
      }
    }

    if (customId.startsWith('par_approve_') || customId.startsWith('par_reject_')) {
      const approve = customId.startsWith('par_approve_')
      return handlePartnershipApproval(interaction, approve)
    }

    if (customId.startsWith('evento_join_')) {
      const [, , slug, slotsStr] = customId.split('_')
      const events = Database.listEventsByGuild(interaction.guild.id)
      const event = events.find((e) => e.name.replace(/[^a-z0-9]/gi, '').slice(0, 12).toLowerCase() === slug)
      if (!event) {
        return interaction.reply({ content: '❌ Evento não encontrado. Foi possivelmente removido.', ephemeral: true })
      }
      Database.registerEventParticipant(event.id, interaction.user.id)
      const participants = Database.getEventParticipants(event.id)
      const slots = Number(slotsStr) || 0
      if (slots > 0 && participants.length > slots) {
        Database.unregisterEventParticipant(event.id, interaction.user.id)
        return interaction.reply({ content: `❌ O evento **${event.name}** já está cheio (${slots} vagas).`, ephemeral: true })
      }
      incrementAchievements({ guild: interaction.guild, userId: interaction.user.id, triggerType: 'event_joined', reason: `Inscrito no evento ${event.name}` }).catch(() => {})
      return interaction.reply({
        content: `✅ Inscrito no evento **${event.name}**! Estás a ocupar a posição **#${participants.length}** de ${slots || '∞'}.\nFica atento ao canal para mais detalhes!`,
        ephemeral: true,
      })
    }

    // Ações de Tickets
    if (customId === 'ticket_claim' || customId === 'claim_ticket') {
      return handleTicketClaim(interaction)
    }

    if (customId === 'ticket_close_request' || customId === 'close_ticket') {
      return handleTicketCloseRequest(interaction)
    }

    if (customId === 'ticket_close_confirm') {
      return handleTicketCloseConfirm(interaction)
    }

    if (customId === 'ticket_close_cancel') {
      return handleTicketCloseCancel(interaction)
    }

    // Botões de giveaway: participação e encerramento (admin)
    if (customId.startsWith('gway_join_')) {
      const giveawayId = customId.replace('gway_join_', '')
      return handleGiveawayJoin(interaction, giveawayId)
    }

    if (customId.startsWith('gway_close_')) {
      const giveawayId = customId.replace('gway_close_', '')
      if (!interaction.member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
        return interaction.reply({ content: 'Apenas staff pode encerrar este giveaway.', ephemeral: true })
      }
      const giveaway = Database.getGiveaway(giveawayId)
      if (!giveaway) return interaction.reply({ content: 'Giveaway não encontrado.', ephemeral: true })
      const winners = await endGiveaway(interaction.guild, giveaway, interaction.user.id)
      return interaction.reply({
        content: winners?.length ? `🔒 Giveaway encerrado! Ganhador(es): ${winners.map((w) => `<@${w}>`).join(' ')}` : '🔒 Giveaway encerrado — sem participantes.',
        ephemeral: true,
      })
    }

    // Botões do painel de tickets com 4 botões (estilo Reaver / Screenshot 1)
    if (['ticket_btn_suporte', 'ticket_btn_denuncia', 'ticket_btn_parceria', 'ticket_btn_sugestao'].includes(customId)) {
      return handleTicketCreateButton(interaction)
    }

    if (customId.startsWith('ticket_')) {
      const catKey = customId.replace('ticket_', '').toLowerCase()
      return handleTicketCreateSelect({
        ...interaction,
        values: [catKey],
      })
    }

    if (customId.startsWith('lfg_join_')) {
      const [, , hostId, vagasStr] = customId.split('_')
      if (interaction.user.id === hostId) {
        return interaction.reply({ content: 'Tu és o organizador desta equipa!', ephemeral: true })
      }
      await interaction.reply({
        content: `🎮 ${interaction.user} quer juntar-se à equipa de <@${hostId}>! Enviem convite e boa sorte no jogo!`,
      })
    }

    // Botão "Código da Sala" (só Valorant): abre modal para o organizador meter o código da lobby
    if (customId.startsWith('lfg_code_')) {
      return handleLfgCodeButton(interaction)
    }

    // Fechar LFG
    if (customId.startsWith('lfg_close_')) {
      const hostId = customId.replace('lfg_close_', '')
      if (interaction.user.id !== hostId && !interaction.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) {
        return interaction.reply({ content: 'Apenas o organizador pode encerrar esta procura de equipa!', ephemeral: true })
      }
      await interaction.update({
        content: '🔒 **Procura de equipa encerrada! Vagas preenchidas.**',
        components: [],
      })
    }
  }
}

setInterval(() => {
  for (const guild of client.guilds.cache.values()) {
    moveInactiveMembers(guild).catch((err) => console.error(`[AFK] ${guild.name}:`, err.message))
  }
}, 60_000).unref()

async function sendTraceXEmbed(report) {
  // Preferir a guild original (se configurada) com canal de auditoria; senão qualquer guild com esses canais
  const candidates = guildId ? [client.guilds.cache.get(guildId)] : [...client.guilds.cache.values()]

  for (const guild of candidates) {
    if (!guild) continue
    const logChannel = guild.channels.cache.find(
      (c) => c.name.includes('auditorias-tracex') || c.name.includes('alertas-mod')
    )
    if (!logChannel || !logChannel.isTextBased()) continue

    const critical = report.criticalCount || report.CriticalCount || 0
    const high = report.highCount || report.HighCount || 0
    const findings = report.allFindings?.length || report.AllFindings?.length || 0

    const embed = new EmbedBuilder()
      .setTitle('🛡️ Relatório de Auditoria TraceX — Alerta Forense')
      .setColor(critical > 0 ? '#EF4444' : high > 0 ? '#F59E0B' : '#10B981')
      .setDescription(`Uma nova inspeção forense foi concluída no sistema do jogador.`)
      .addFields(
        { name: '🚨 Indícios Críticos', value: `\`${critical}\``, inline: true },
        { name: '⚠️ Indícios Altos', value: `\`${high}\``, inline: true },
        { name: '📂 Total Evidências', value: `\`${findings}\``, inline: true },
        { name: '⏱️ Duração', value: `\`${report.duration || '—'}\``, inline: true }
      )
      .setFooter({ text: 'TraceX Forensics Integration • XPK Security Desk' })
      .setTimestamp()

    await logChannel.send({ embeds: [embed] })
    return true
  }
  return false
}

// Encerramento controlado: o host pode reiniciar o processo após falhas e deploys.
let shuttingDown = false
async function shutdown(reason, exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  console.info(`[Shutdown] ${reason}`)
  try { client.destroy() } catch {}
  try { Database.close() } catch {}
  process.exit(exitCode)
}

process.once('SIGTERM', () => { void shutdown('SIGTERM') })
process.once('SIGINT', () => { void shutdown('SIGINT') })
process.on('unhandledRejection', (reason) => {
  console.error('[Fatal] Promise rejeitada sem tratamento:', reason?.code || reason?.name || 'unhandled_rejection')
  void shutdown('unhandledRejection', 1)
})
process.on('uncaughtException', (err) => {
  console.error('[Fatal] Exceção não tratada:', err?.code || err?.name || 'uncaught_exception')
  void shutdown('uncaughtException', 1)
})

// O host gere o reinício se o login falhar; não deixar um processo vazio ativo.
client.login(token).catch((err) => {
  console.error('[Startup] Falha ao iniciar sessão Discord:', err?.code || err?.name || 'login_failed')
  void shutdown('login_failed', 1)
})
