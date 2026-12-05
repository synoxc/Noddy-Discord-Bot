import { Database } from '../core/database.js'

export const PLAN_CATALOG = Object.freeze({
  free: {
    name: 'Noddy Free',
    rank: 0,
    limits: { aiRequestsPerDay: 40, activeGiveaways: 3, automationRules: 3, visualPresets: 3, backups: 1 },
    features: ['command_os', 'visual_responses', 'moderation', 'tickets', 'xp', 'community', 'music'],
  },
  pro: {
    name: 'Noddy Pro',
    rank: 1,
    limits: { aiRequestsPerDay: 500, activeGiveaways: 25, automationRules: 30, visualPresets: 20, backups: 30 },
    features: ['command_os', 'visual_responses', 'moderation', 'tickets', 'xp', 'community', 'music', 'ai_memory', 'advanced_automations', 'premium_visuals', 'analytics', 'scheduled_content'],
  },
  business: {
    name: 'Noddy Business',
    rank: 2,
    limits: { aiRequestsPerDay: 3000, activeGiveaways: 100, automationRules: 200, visualPresets: 100, backups: 180 },
    features: ['command_os', 'visual_responses', 'moderation', 'tickets', 'xp', 'community', 'music', 'ai_memory', 'advanced_automations', 'premium_visuals', 'analytics', 'scheduled_content', 'multi_guild', 'audit_exports', 'priority_rendering'],
  },
})

export function getGuildPlan(guildId) {
  const entitlement = Database.getGuildEntitlement(guildId)
  const key = PLAN_CATALOG[entitlement.plan] ? entitlement.plan : 'free'
  return { key, ...PLAN_CATALOG[key], entitlement }
}

export function hasPlanFeature(guildId, feature) {
  return getGuildPlan(guildId).features.includes(feature)
}

export function getPlanLimit(guildId, limit) {
  return getGuildPlan(guildId).limits[limit] ?? null
}

// Centraliza o bloqueio para funcionalidades futuras. Mantém as ferramentas
// existentes abertas e devolve informação suficiente para uma interface clara.
export function requirePlanFeature(guildId, feature) {
  const plan = getGuildPlan(guildId)
  if (plan.features.includes(feature)) return { allowed: true, plan }
  const required = Object.entries(PLAN_CATALOG).find(([, value]) => value.features.includes(feature))
  return {
    allowed: false,
    plan,
    requiredPlan: required?.[0] || 'pro',
    message: `Esta funcionalidade faz parte do ${required?.[1]?.name || 'Noddy Pro'}.`,
  }
}

