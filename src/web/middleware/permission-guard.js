import { fetchUserGuilds, hasGuildManagePermission } from '../services/discord-oauth.js'

// Cache de permissões por sessão (evita bater nos rate limits da API Discord)
const GUILD_CACHE = new Map() // userId -> { timestamp, guilds }
const CACHE_TTL_MS = 60 * 1000

export async function permissionGuard(req, res, next) {
  const guildId = req.params.guildId || req.body.guild_id || req.query.guild_id
  if (!guildId) {
    return res.status(400).json({ ok: false, error: 'ID do servidor (guildId) é obrigatório.' })
  }

  const userId = req.user?.id
  if (!userId) {
    return res.status(401).json({ ok: false, error: 'Não autenticado.' })
  }

  try {
    let cached = GUILD_CACHE.get(userId)
    if (!cached || Date.now() - cached.timestamp > CACHE_TTL_MS) {
      const guilds = await fetchUserGuilds(req.accessToken)
      cached = { timestamp: Date.now(), guilds }
      GUILD_CACHE.set(userId, cached)
    }

    const targetGuild = cached.guilds.find((g) => g.id === guildId)
    if (!targetGuild) {
      return res.status(403).json({ ok: false, error: 'Não pertences a este servidor ou não tens permissões nele.' })
    }

    if (!hasGuildManagePermission(targetGuild)) {
      return res.status(403).json({
        ok: false,
        error: 'Acesso negado: precisas do cargo Administrador ou Gerir Servidor para aceder ao dashboard deste servidor.',
      })
    }

    req.targetGuild = targetGuild
    next()
  } catch (err) {
    console.error('[PermissionGuard] Erro ao validar permissões:', err.message)
    return res.status(500).json({ ok: false, error: 'Falha ao validar permissões com o Discord.' })
  }
}
