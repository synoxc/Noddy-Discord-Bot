import { Database } from '../core/database.js'

const DAY_MS = 24 * 60 * 60 * 1000
export const VOICE_RETENTION_SWEEP_MS = DAY_MS
let schedulerStarted = false

export function runVoiceRetentionSweep({ database = Database, now = Date.now() } = {}) {
  let policies
  try { policies = database.listVoiceRetentionPolicies() } catch (error) {
    if (/no such table/i.test(error?.message || '')) return { disabled: true, pruned: 0 }
    throw error
  }
  let pruned = 0
  for (const policy of policies) {
    const days = Number(policy.retention_days)
    if (!Number.isInteger(days) || days < 1 || days > 365) continue
    pruned += database.pruneVoiceTranscripts(policy.guild_id, now - days * DAY_MS)
  }
  return { disabled: false, guilds: policies.length, pruned }
}

export function startVoiceRetentionScheduler({ logger = console } = {}) {
  if (schedulerStarted) return null
  schedulerStarted = true
  const run = () => {
    try {
      const result = runVoiceRetentionSweep()
      if (result.pruned > 0) logger.log(`[Privacy] Retenção de voz aplicada a ${result.guilds} guild(s); ${result.pruned} transcrição(ões) removida(s).`)
    } catch (error) {
      logger.error('[Privacy] Falha na rotina de retenção de voz:', error?.code || 'database_error')
    }
  }
  const initial = setTimeout(run, 60_000)
  const interval = setInterval(run, VOICE_RETENTION_SWEEP_MS)
  initial.unref?.()
  interval.unref?.()
  return { stop() { clearTimeout(initial); clearInterval(interval); schedulerStarted = false } }
}
