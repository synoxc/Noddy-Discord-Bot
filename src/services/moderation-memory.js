import { Database } from '../core/database.js'

/**
 * Memória persistente de moderação.
 *
 * Guarda apenas resumos estruturados de eventos relevantes (não conversas
 * integrais, nem conteúdo de todo o chat). Cada evento tem: user_id, guild_id,
 * timestamp, tipo, resumo, evidências, ação, confiança e moderator/source.
 *
 * A memória serve para dar CONTEXTO e melhorar a qualidade da análise — nunca
 * para criar acusações automáticas. Nunca inferir intenção sem evidência.
 *
 * Todos os eventos são pesquisados por (guild_id, user_id) para não misturar
 * acontecimentos de servidores diferentes.
 */

// Confiança mínima para considerar um evento "registável" (evita ruído).
export const MIN_CONFIDENCE = 0.4
// Número máximo de eventos a devolver como contexto.
export const MAX_CONTEXT_EVENTS = 20

// Tipos de evento de moderação reconhecidos (extensível).
export const EVENT_TYPES = new Set([
  'harassment',      // assédio
  'spam',            // spam / flood
  'toxicity',        // toxicidade / linguagem abusiva
  'cheating',        // batota / trapaça
  'inappropriate',   // conteúdo inapropriado
  'doxxing',         // partilha de dados pessoais
  'impersonation',   // fazer-se passar por outro
  'rule_violation',  // violação genérica de regras
  'warning',         // aviso emitido
  'action',          // ação de moderação aplicada
  'other',           // outro
])

// Normaliza um event_type livre para um dos tipos reconhecidos.
export function normalizeEventType(type) {
  const t = String(type || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
  return EVENT_TYPES.has(t) ? t : 'other'
}

// Valida e limita a confiança a [0, 1].
export function clampConfidence(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return 0.5
  return Math.min(1, Math.max(0, n))
}

// Resumo curto de segurança gerado a partir de texto livre, se não for dado.
export function summarize(text, maxLen = 200) {
  if (!text) return ''
  const cleaned = String(text)
    .replace(/<[@#&]!?[0-9]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
  return cleaned.length <= maxLen ? cleaned : `${cleaned.slice(0, maxLen)}…`
}

function buildContext(events) {
  return events.map((e) => ({
    timestamp: e.created_at,
    type: e.event_type,
    summary: e.summary,
    action: e.action || null,
    confidence: e.confidence,
    source: e.source || null,
    memoryId: e.id,
  }))
}

export const ModerationMemory = {
  /**
   * Regista um evento de moderação na memória persistente.
   * Apenas eventos com confiança >= MIN_CONFIDENCE são guardados.
   * Grava também um audit log da criação.
   */
  record({ guildId, userId, eventType, summary, evidence = null, action = null, confidence = 0.5, moderatorId = null, source = null, facts = null, reason = null }) {
    const type = normalizeEventType(eventType)
    const conf = clampConfidence(confidence)

    // Não registar eventos sem confiança suficiente nem resumos vazios.
    if (conf < MIN_CONFIDENCE) {
      return { ok: false, registered: false, message: `Confiança (${conf}) abaixo do mínimo (${MIN_CONFIDENCE}); evento não registado.` }
    }
    const finalSummary = summarize(summary)
    if (!finalSummary) {
      return { ok: false, registered: false, message: 'Resumo vazio; evento não registado.' }
    }

    const id = Database.createModMemory({
      guildId,
      userId,
      eventType: type,
      summary: finalSummary,
      evidence,
      action,
      confidence: conf,
      moderatorId,
      source,
      facts,
    })

    Database.auditMemory({
      actorId: moderatorId || 'system',
      action: 'CREATE',
      subjectUserId: userId,
      memoryId: Number(id),
      reason: reason || null,
    })

    return { ok: true, registered: true, memoryId: Number(id), eventType: type, confidence: conf }
  },

  /**
   * Recupera o histórico relevante de um utilizador DENTRO de uma guild.
   * Devolve sempre o contexto estruturado (não mensagens integrais).
   */
  retrieve({ guildId, userId, limit = MAX_CONTEXT_EVENTS }) {
    const events = Database.getModMemory(guildId, userId, limit)
    return {
      userId,
      guildId,
      count: Database.countModMemory(guildId, userId),
      events: buildContext(events),
    }
  },

  /**
   * Recupera histórico de um utilizador em TODAS as guilds (para visão global),
   * incluindo a guild de origem em cada evento. Útil para contexto entre servers.
   */
  retrieveAll({ userId, limit = MAX_CONTEXT_EVENTS }) {
    const events = Database.getModMemoryByUser(userId, limit)
    return {
      userId,
      count: events.length,
      events: buildContext(events),
    }
  },

  /**
   * Apaga TODO o histórico de memória de um utilizador numa guild.
   * Ação destrutiva — grava audit log com o moderador/sistema e motivo.
   */
  forget({ guildId, userId, actorId, reason = null }) {
    const result = Database.forgetModMemory(guildId, userId)
    Database.auditMemory({
      actorId: actorId || 'system',
      action: 'CLEAR',
      subjectUserId: userId,
      reason: reason || null,
    })
    return { ok: true, deleted: result.changes }
  },

  /** Audit log de um moderador/sistema sobre a memória. */
  audit(actorId, limit = 20) {
    return Database.getMemoryAudit(actorId, limit)
  },
}
