import express from 'express'
import { authGuard } from '../middleware/auth-guard.js'
import { permissionGuard } from '../middleware/permission-guard.js'
import { fetchUserGuilds, hasGuildManagePermission } from '../services/discord-oauth.js'
import { Database } from '../../core/database.js'
import { getGuildPlan } from '../../services/entitlement-service.js'

export const guildsRouter = express.Router()

/**
 * Retorna os servidores que o utilizador tem autorização para gerir
 */
guildsRouter.get('/', authGuard, async (req, res) => {
  try {
    const allGuilds = await fetchUserGuilds(req.accessToken)
    const manageable = allGuilds.filter(hasGuildManagePermission).map((g) => {
      const settings = Database.getGuildSettings(g.id)
      return {
        id: g.id,
        name: g.name,
        icon: g.icon
          ? `https://cdn.discordapp.com/icons/${g.id}/${g.icon}.${g.icon.startsWith('a_') ? 'gif' : 'png'}?size=128`
          : null,
        owner: g.owner,
        configured: Boolean(settings),
        // O OAuth devolve todos os servidores que o utilizador pode gerir; não
        // devemos apresentar o painel como disponível se o bot não estiver lá.
        botInstalled: Boolean(req.discordClient?.guilds.cache.has(g.id)),
      }
    })

    res.json({ ok: true, guilds: manageable })
  } catch (err) {
    console.error('[Guilds] Erro ao listar servidores:', err.message)
    res.status(500).json({ ok: false, error: 'Falha ao carregar servidores do Discord.' })
  }
})

/**
 * Retorna resumo do servidor selecionado
 */
guildsRouter.get('/:guildId', authGuard, permissionGuard, (req, res) => {
  const { guildId } = req.params
  try {
    const settings = Database.getGuildSettings(guildId) || {}
    const levelRoles = Database.getLevelRoles(guildId) || []
    const tickets = Database.getTicketsByGuild(guildId)
    const giveaways = Database.listActiveGiveaways(guildId)
    const events = Database.listEventsByGuild(guildId, false)
    const plan = getGuildPlan(guildId)
    const configuredModules = [settings.nodi_guide_channel_id, settings.ai_reply_channel_id, settings.ticket_category_id, settings.mod_log_channel_id, settings.free_games_channel_id, settings.giveaways_channel_id, settings.achievements_channel_id].filter(Boolean).length
    const liveGuild = req.targetGuild

    res.json({
      ok: true,
      guild: {
        id: req.targetGuild.id,
        name: req.targetGuild.name,
        icon: req.targetGuild.icon
          ? `https://cdn.discordapp.com/icons/${req.targetGuild.id}/${req.targetGuild.icon}.png?size=128`
          : null,
      },
      settings,
      plan: { key: plan.key, name: plan.name, limits: plan.limits, features: plan.features },
      stats: {
        levelRolesCount: levelRoles.length,
        ticketsCount: tickets.length,
        activeGiveawaysCount: giveaways.length,
        upcomingEventsCount: events.length,
        membersCount: liveGuild.memberCount || 0,
        channelsCount: liveGuild.channels?.cache?.size || 0,
        rolesCount: Math.max(0, (liveGuild.roles?.cache?.size || 1) - 1),
        configuredModules,
        healthScore: Math.min(100, 36 + configuredModules * 8 + ((liveGuild.memberCount || 0) >= 25 ? 4 : 0) + ((liveGuild.channels?.cache?.size || 0) >= 8 ? 4 : 0)),
      },
    })
  } catch (err) {
    console.error('[GuildDetails] Erro:', err.message)
    res.status(500).json({ ok: false, error: 'Falha ao carregar detalhes do servidor.' })
  }
})
