import { Database } from '../../core/database.js'

/**
 * Regista ações realizadas pelo utilizador no dashboard na auditoria do servidor
 */
export function auditAction(req, { action, details = '', targetId = null }) {
  try {
    const guildId = req.params?.guildId || req.body?.guild_id || req.targetGuild?.id
    const actorId = req.user?.id || 'dashboard_anonymous'
    const fullReason = `[Dashboard Web] ${req.user ? `${req.user.username} (${req.user.id})` : 'Web'}: ${details}`

    if (guildId) {
      Database.logModeration(guildId, actorId, action, targetId || actorId, fullReason)
    }
  } catch (err) {
    console.error('[AuditAction] Erro ao gravar auditoria:', err.message)
  }
}
