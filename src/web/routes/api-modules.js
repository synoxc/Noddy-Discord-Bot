import express from 'express'
import { authGuard } from '../middleware/auth-guard.js'
import { permissionGuard } from '../middleware/permission-guard.js'
import { csrfGuard } from '../middleware/csrf.js'
import { auditAction } from '../middleware/audit.js'
import { Database } from '../../core/database.js'
import { GIVEAWAY_DURATIONS, endGiveaway, startGiveaway } from '../../services/giveaway-service.js'
import { activateServerLockdown, deactivateServerLockdown, getServerControlSnapshot } from '../../services/server-control-service.js'

export const apiModulesRouter = express.Router()

// Middleware padrão para todas as rotas dos módulos: Autenticado + Permissão no Servidor
apiModulesRouter.use('/:guildId', authGuard, permissionGuard)

/* ==========================================================================
   1. MODERAÇÃO & FORENSE
   ========================================================================== */
apiModulesRouter.get('/:guildId/moderation', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    const logs = Database.db?.prepare(
      'SELECT * FROM moderation_log WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50'
    )?.all(guildId) || []

    const memoryCases = Database.db?.prepare(
      'SELECT * FROM moderation_memory_events WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50'
    )?.all(guildId) || []

    res.json({
      ok: true,
      settings: {
        mod_log_channel_id: settings.mod_log_channel_id || null,
        anti_raid: Boolean(settings.anti_raid),
        automod_enabled: Boolean(settings.automod_enabled),
        automod_bad_words: settings.automod_bad_words !== 0,
        automod_spam: settings.automod_spam !== 0,
        automod_invites: Boolean(settings.automod_invites),
        automod_caps: Boolean(settings.automod_caps),
        automod_links: Boolean(settings.automod_links),
        automod_timeout_seconds: Number(settings.automod_timeout_seconds) || 0,
        blocked_words: (() => { try { return JSON.parse(settings.automod_bad_words_json || '[]') } catch { return [] } })(),
      },
      logs,
      memoryCases,
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/moderation', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const {
    mod_log_channel_id, anti_raid, automod_enabled, automod_bad_words,
    automod_spam, automod_invites, automod_caps, automod_links,
    automod_timeout_seconds, blocked_words,
  } = req.body
  try {
    const wordList = Array.isArray(blocked_words)
      ? blocked_words
      : String(blocked_words || '').split(/[\n,]/)
    const cleanWords = [...new Set(wordList.map((word) => String(word).trim().toLocaleLowerCase('pt-PT')).filter(Boolean))].slice(0, 200)
    Database.saveGuildSettings(guildId, {
      mod_log_channel_id: mod_log_channel_id || null,
      anti_raid: anti_raid ? 1 : 0,
      automod_enabled: automod_enabled ? 1 : 0,
      automod_bad_words: automod_bad_words === false ? 0 : 1,
      automod_spam: automod_spam === false ? 0 : 1,
      automod_invites: automod_invites ? 1 : 0,
      automod_caps: automod_caps ? 1 : 0,
      automod_links: automod_links ? 1 : 0,
      automod_timeout_seconds: Math.max(0, Math.min(2419200, Number(automod_timeout_seconds) || 0)),
      automod_bad_words_json: JSON.stringify(cleanWords),
    })
    auditAction(req, { action: 'UPDATE_MODERATION_SETTINGS', details: 'Configurações de moderação atualizadas no dashboard' })
    res.json({ ok: true, message: 'Configurações de moderação gravadas com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   2. TICKETS & ATENDIMENTO
   ========================================================================== */
apiModulesRouter.get('/:guildId/tickets', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    const allTickets = Database.db?.prepare(
      'SELECT * FROM tickets WHERE guild_id = ? ORDER BY created_at DESC LIMIT 50'
    )?.all(guildId) || []

    res.json({
      ok: true,
      settings: {
        ticket_category_id: settings.ticket_category_id || null,
        ai_ticket_enabled: Boolean(settings.ai_ticket_enabled),
        ai_ticket_handoff: settings.ai_ticket_handoff !== 0,
      },
      tickets: allTickets,
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/tickets', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const { ticket_category_id, ai_ticket_enabled, ai_ticket_handoff } = req.body
  try {
    Database.saveGuildSettings(guildId, {
      ticket_category_id: ticket_category_id || null,
      ai_ticket_enabled: ai_ticket_enabled ? 1 : 0,
      ai_ticket_handoff: ai_ticket_handoff === false ? 0 : 1,
    })
    auditAction(req, { action: 'UPDATE_TICKET_SETTINGS', details: `Categoria de tickets definida para ${ticket_category_id}` })
    res.json({ ok: true, message: 'Configurações de tickets atualizadas.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   3. XP, NÍVEIS & LEVEL ROLES
   ========================================================================== */
apiModulesRouter.get('/:guildId/xp', (req, res) => {
  const { guildId } = req.params
  try {
    const leaderboard = Database.getLeaderboard(guildId, 25)
    const levelRoles = Database.getLevelRoles(guildId)
    const settings = Database.getGuildSettings(guildId) || {}

    res.json({
      ok: true,
      leaderboard,
      levelRoles,
      settings: {
        xp_multiplier: settings.xp_multiplier || 1.0,
      },
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/xp/roles', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const { level, role_id } = req.body
  if (!level || !role_id) return res.status(400).json({ ok: false, error: 'Nível e Cargo são obrigatórios.' })

  try {
    Database.setLevelRole(guildId, Number(level), String(role_id))
    auditAction(req, { action: 'SET_LEVEL_ROLE', details: `Recompensa Nível ${level} associada ao cargo ${role_id}` })
    res.json({ ok: true, message: `Recompensa de Nível ${level} gravada.` })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.delete('/:guildId/xp/roles/:level', csrfGuard, (req, res) => {
  const { guildId, level } = req.params
  try {
    Database.clearLevelRole(guildId, Number(level))
    auditAction(req, { action: 'CLEAR_LEVEL_ROLE', details: `Recompensa de Nível ${level} removida` })
    res.json({ ok: true, message: `Recompensa de Nível ${level} removida.` })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   4. GIVEAWAYS & SORTEIOS
   ========================================================================== */
apiModulesRouter.get('/:guildId/giveaways', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    const giveaways = Database.listAllGiveaways(guildId)
    res.json({
      ok: true,
      settings: { giveaways_channel_id: settings.giveaways_channel_id || null },
      giveaways,
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/giveaways', csrfGuard, async (req, res) => {
  const { guildId } = req.params
  const { prize, winners = 1, durationKey, channel_id, requirement = null } = req.body

  if (!prize || !channel_id) {
    return res.status(400).json({ ok: false, error: 'Prémio e Canal são obrigatórios.' })
  }
  if (!GIVEAWAY_DURATIONS[durationKey]) {
    return res.status(400).json({ ok: false, error: 'Escolhe uma duração válida para o sorteio.' })
  }
  if (!Number.isInteger(Number(winners)) || Number(winners) < 1 || Number(winners) > 25) {
    return res.status(400).json({ ok: false, error: 'O número de vencedores tem de estar entre 1 e 25.' })
  }

  try {
    const guild = req.discordClient?.guilds.cache.get(guildId)
    if (!guild) {
      return res.status(409).json({ ok: false, error: 'O bot não está ligado a este servidor. Adiciona-o antes de criar o sorteio.' })
    }
    const channel = guild.channels.cache.get(String(channel_id))
    if (!channel?.isTextBased() || typeof channel.send !== 'function') {
      return res.status(400).json({ ok: false, error: 'Escolhe um canal de texto válido deste servidor.' })
    }
    const giveaway = await startGiveaway({
      guild,
      channel,
      createdBy: req.user,
      prize: String(prize).trim().slice(0, 300),
      durationKey,
      winners: Number(winners),
      requirement: requirement ? String(requirement).trim().slice(0, 300) : null,
    })

    auditAction(req, { action: 'CREATE_GIVEAWAY', details: `Sorteio "${giveaway.prize}" publicado no canal ${channel.id}` })
    res.json({ ok: true, id: giveaway.id, message: 'Sorteio publicado no Discord com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/giveaways/:id/end', csrfGuard, async (req, res) => {
  const { guildId, id } = req.params
  try {
    const giveaway = Database.getGiveaway(id)
    if (!giveaway || giveaway.guild_id !== guildId) {
      return res.status(404).json({ ok: false, error: 'Sorteio não encontrado neste servidor.' })
    }
    const guild = req.discordClient?.guilds.cache.get(guildId)
    if (!guild) {
      return res.status(409).json({ ok: false, error: 'O bot não está ligado a este servidor; não é possível anunciar o resultado.' })
    }
    await endGiveaway(guild, giveaway, req.user.id)
    auditAction(req, { action: 'END_GIVEAWAY', details: `Sorteio ${id} encerrado pelo utilizador` })
    res.json({ ok: true, message: 'Sorteio encerrado e resultado publicado no Discord.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   5. EVENTOS & TORNEIOS
   ========================================================================== */
apiModulesRouter.get('/:guildId/events', (req, res) => {
  const { guildId } = req.params
  try {
    const events = Database.listEventsByGuild(guildId, false)
    res.json({ ok: true, events })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/events', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const { game, name, description, dateText, prize, slots = 0, channel_id } = req.body

  if (!game || !name) {
    return res.status(400).json({ ok: false, error: 'Jogo e Nome do evento são obrigatórios.' })
  }

  try {
    const id = `ev_${Date.now().toString(36)}`
    Database.createEvent({
      id,
      guildId,
      game,
      name,
      description: description || null,
      dateText: dateText || null,
      prize: prize || null,
      slots: Number(slots) || 0,
      channelId: channel_id || null,
      actorId: req.user.id,
    })

    auditAction(req, { action: 'CREATE_EVENT', details: `Evento "${name}" (${game}) criado no dashboard` })
    res.json({ ok: true, id, message: 'Evento registado com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.delete('/:guildId/events/:id', csrfGuard, (req, res) => {
  const { id } = req.params
  try {
    Database.deleteEvent(id)
    auditAction(req, { action: 'DELETE_EVENT', details: `Evento ${id} removido` })
    res.json({ ok: true, message: 'Evento removido com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   6. LFG (LOOKING FOR GROUP)
   ========================================================================== */
apiModulesRouter.get('/:guildId/lfg', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    res.json({
      ok: true,
      settings: {
        lfg_channel_id: settings.lfg_channel_id || null,
        active_games: ['valorant', 'fc26', 'fortnite', 'roblox', 'cs2'],
      },
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   7. MÚSICA & VOZ
   ========================================================================== */
apiModulesRouter.get('/:guildId/music', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    res.json({
      ok: true,
      settings: {
        default_volume: settings.default_volume || 100,
        voice_retention_days: settings.voice_retention_days || 0,
        dj_role_id: settings.dj_role_id || null,
      },
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/music', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const { default_volume, voice_retention_days, dj_role_id } = req.body

  try {
    Database.saveGuildSettings(guildId, {
      default_volume: Number(default_volume) || 100,
      voice_retention_days: Number(voice_retention_days) || 0,
      dj_role_id: dj_role_id || null,
    })

    auditAction(req, { action: 'UPDATE_MUSIC_SETTINGS', details: 'Parâmetros de áudio e retenção atualizados' })
    res.json({ ok: true, message: 'Definições de áudio gravadas com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   8. INTELIGÊNCIA ARTIFICIAL (NODY)
   ========================================================================== */
apiModulesRouter.get('/:guildId/ai', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    res.json({
      ok: true,
      settings: {
        ai_reply_channel_id: settings.ai_reply_channel_id || null,
        ai_model: settings.ai_model || 'auto',
        ai_persona: settings.ai_persona || 'gamer',
      },
      providers: {
        groq: Boolean(process.env.GROQ_API_KEY),
        gemini: Boolean(process.env.GEMINI_API_KEY),
        nvidia: Boolean(process.env.NVIDIA_API_KEY),
        openai: Boolean(process.env.OPENAI_API_KEY),
      },
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/ai', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const { ai_reply_channel_id, ai_model, ai_persona } = req.body

  try {
    Database.saveGuildSettings(guildId, {
      ai_reply_channel_id: ai_reply_channel_id || null,
      ai_model: ['auto', 'groq', 'gemini', 'nvidia', 'openai'].includes(ai_model) ? ai_model : 'auto',
      ai_persona: ['gamer', 'formal', 'creative'].includes(ai_persona) ? ai_persona : 'gamer',
    })

    auditAction(req, { action: 'UPDATE_AI_SETTINGS', details: 'Modelo e canal de respostas IA configurados' })
    res.json({ ok: true, message: 'Configurações de IA atualizadas com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ==========================================================================
   9. CREATOR ALERTS & NOTIFICAÇÕES
   ========================================================================== */
apiModulesRouter.get('/:guildId/alerts', (req, res) => {
  const { guildId } = req.params
  try {
    const feeds = Database.getPatchFeeds(guildId)
    const settings = Database.getGuildSettings(guildId) || {}

    res.json({
      ok: true,
      feeds,
      creators: Database.listCreatorAlerts(guildId),
      capabilities: {
        youtube: true,
        twitch: Boolean(process.env.TWITCH_CLIENT_ID && (process.env.TWITCH_ACCESS_TOKEN || process.env.TWITCH_CLIENT_SECRET)),
        tiktok: false,
        kick: Boolean(process.env.KICK_ACCESS_TOKEN || (process.env.KICK_CLIENT_ID && process.env.KICK_CLIENT_SECRET)),
      },
      settings: {
        free_games_channel_id: settings.free_games_channel_id || null,
      },
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/alerts/creator', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const platform = String(req.body.platform || '').toLowerCase()
  const account = String(req.body.account || '').trim().slice(0, 200)
  const channelId = String(req.body.channel_id || '').trim()
  if (!['youtube', 'twitch', 'tiktok', 'kick'].includes(platform)) return res.status(400).json({ ok: false, error: 'Plataforma inválida.' })
  if (!account || !channelId) return res.status(400).json({ ok: false, error: 'Conta e canal são obrigatórios.' })
  try {
    const alert = Database.upsertCreatorAlert({ guildId, platform, account, channelId, enabled: true })
    auditAction(req, { action: 'UPSERT_CREATOR_ALERT', details: `${platform}:${account} → ${channelId}` })
    res.json({ ok: true, alert, message: 'Criador associado ao servidor.' })
  } catch (error) { res.status(500).json({ ok: false, error: error.message }) }
})

apiModulesRouter.delete('/:guildId/alerts/creator/:id', csrfGuard, (req, res) => {
  try {
    Database.deleteCreatorAlert(req.params.guildId, req.params.id)
    auditAction(req, { action: 'DELETE_CREATOR_ALERT', details: `Alerta ${req.params.id} removido` })
    res.json({ ok: true, message: 'Alerta removido.' })
  } catch (error) { res.status(500).json({ ok: false, error: error.message }) }
})

apiModulesRouter.post('/:guildId/alerts/patchnotes', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const { game = 'valorant', channel_id } = req.body

  if (!channel_id) return res.status(400).json({ ok: false, error: 'Canal é obrigatório.' })

  try {
    Database.setPatchFeed(guildId, game, channel_id)
    auditAction(req, { action: 'SET_PATCH_FEED', details: `Feed de ${game} associado ao canal ${channel_id}` })
    res.json({ ok: true, message: `Feed de ${game} configurado no canal selecionado.` })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

/* ========================================================================== 
   10. CENTRO DE ADMINISTRAÇÃO DO SERVIDOR
   ========================================================================== */
apiModulesRouter.get('/:guildId/administration', async (req, res) => {
  const guild = req.discordClient?.guilds.cache.get(req.params.guildId)
  if (!guild) return res.status(409).json({ ok: false, error: 'O Noddy não está ligado a este servidor.' })
  try {
    const snapshot = await getServerControlSnapshot(guild)
    res.json({ ok: true, owner: Boolean(req.targetGuild?.owner), ...snapshot })
  } catch (error) {
    res.status(500).json({ ok: false, error: 'Não foi possível ler o estado administrativo do servidor.' })
  }
})

apiModulesRouter.post('/:guildId/administration/lockdown', csrfGuard, async (req, res) => {
  if (!req.targetGuild?.owner) return res.status(403).json({ ok: false, error: 'Só o dono do servidor pode alterar o lockdown global.' })
  const guild = req.discordClient?.guilds.cache.get(req.params.guildId)
  if (!guild) return res.status(409).json({ ok: false, error: 'O Noddy não está ligado a este servidor.' })
  const action = req.body?.action === 'deactivate' ? 'deactivate' : 'activate'
  try {
    const result = action === 'activate'
      ? await activateServerLockdown(guild, req.user.id)
      : await deactivateServerLockdown(guild, req.user.id)
    auditAction(req, { action: action === 'activate' ? 'SERVER_LOCKDOWN' : 'SERVER_UNLOCK', details: JSON.stringify(result) })
    res.json({ ok: true, ...result, lockdown: action === 'activate' })
  } catch (error) {
    res.status(400).json({ ok: false, error: error.message })
  }
})

/* ========================================================================== 
   11. CONFIGURAÇÕES GERAIS DO SERVIDOR
   ========================================================================== */
apiModulesRouter.get('/:guildId/settings', (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    res.json({
      ok: true,
      settings: {
        afk_channel_id: settings.afk_channel_id || null,
        afk_delay_ms: settings.afk_delay_ms || 300000,
        mod_log_channel_id: settings.mod_log_channel_id || null,
        ticket_category_id: settings.ticket_category_id || null,
        free_games_channel_id: settings.free_games_channel_id || null,
        giveaways_channel_id: settings.giveaways_channel_id || null,
        ai_reply_channel_id: settings.ai_reply_channel_id || null,
        visual_ui_enabled: settings.visual_ui_enabled !== 0,
        visual_ui_primary_color: settings.visual_ui_primary_color || '#1685FF',
        visual_ui_accent_color: settings.visual_ui_accent_color || '#FFD43B',
        visual_ui_style: settings.visual_ui_style || 'playful',
        visual_ui_mascot: settings.visual_ui_mascot || 'auto',
        visual_ui_density: settings.visual_ui_density || 'balanced',
      },
    })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})

apiModulesRouter.post('/:guildId/settings', csrfGuard, (req, res) => {
  const { guildId } = req.params
  const {
    afk_channel_id,
    afk_delay_ms,
    mod_log_channel_id,
    ticket_category_id,
    free_games_channel_id,
    giveaways_channel_id,
    ai_reply_channel_id,
    visual_ui_enabled,
    visual_ui_primary_color,
    visual_ui_accent_color,
    visual_ui_style,
    visual_ui_mascot,
    visual_ui_density,
  } = req.body

  try {
    Database.saveGuildSettings(guildId, {
      afk_channel_id: afk_channel_id || null,
      afk_delay_ms: Number(afk_delay_ms) || 300000,
      mod_log_channel_id: mod_log_channel_id || null,
      ticket_category_id: ticket_category_id || null,
      free_games_channel_id: free_games_channel_id || null,
      giveaways_channel_id: giveaways_channel_id || null,
      ai_reply_channel_id: ai_reply_channel_id || null,
      visual_ui_enabled: visual_ui_enabled === false ? 0 : 1,
      visual_ui_primary_color: /^#[0-9a-f]{6}$/i.test(visual_ui_primary_color || '') ? visual_ui_primary_color.toUpperCase() : '#1685FF',
      visual_ui_accent_color: /^#[0-9a-f]{6}$/i.test(visual_ui_accent_color || '') ? visual_ui_accent_color.toUpperCase() : '#FFD43B',
      visual_ui_style: ['playful', 'night', 'clean'].includes(visual_ui_style) ? visual_ui_style : 'playful',
      visual_ui_mascot: ['auto', 'happy', 'cool', 'king', 'shield', 'laptop', 'wave', 'zen'].includes(visual_ui_mascot) ? visual_ui_mascot : 'auto',
      visual_ui_density: ['compact', 'balanced', 'showcase'].includes(visual_ui_density) ? visual_ui_density : 'balanced',
    })

    auditAction(req, { action: 'UPDATE_GENERAL_SETTINGS', details: 'Configurações globais do servidor atualizadas no dashboard' })
    res.json({ ok: true, message: 'Configurações gerais gravadas com sucesso.' })
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message })
  }
})
