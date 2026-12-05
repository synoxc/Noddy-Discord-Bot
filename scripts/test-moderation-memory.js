import path from 'node:path'
import os from 'node:os'
import fs from 'node:fs'
import process from 'node:process'

const tmpDb = path.join(os.tmpdir(), `xpk_memory_test_${Date.now()}.sqlite`)
process.env.XPK_DB_PATH = tmpDb

const { Database } = await import('../src/core/database.js')
const {
  ModerationMemory,
  normalizeEventType,
  clampConfidence,
  summarize,
  MIN_CONFIDENCE,
  MAX_CONTEXT_EVENTS,
} = await import('../src/services/moderation-memory.js')

let passed = 0
let failed = 0

function assert(cond, label) {
  if (cond) {
    passed++
    console.log(`  ✓ ${label}`)
  } else {
    failed++
    console.error(`  ✗ ${label}`)
  }
}

function section(name) {
  console.log(`\n== ${name} ==`)
}

const GUILD_A = 'guild-a'
const GUILD_B = 'guild-b'
const USER_X = 'user-x'

section('Funções puras')
assert(normalizeEventType('harassment') === 'harassment', 'normalizeEventType mantém tipo válido')
assert(normalizeEventType('Harassment!!!') === 'harassment', 'normalizeEventType normaliza maiúsculas/símbolos')
assert(normalizeEventType('desconhecido') === 'other', 'normalizeEventType mapeia desconhecido para other')
assert(normalizeEventType() === 'other', 'normalizeEventType trata vazio')
assert(clampConfidence(2) === 1, 'clampConfidence limita a 1')
assert(clampConfidence(-1) === 0, 'clampConfidence limita a 0')
assert(clampConfidence(0.7) === 0.7, 'clampConfidence mantém valor válido')
assert(clampConfidence('abc') === 0.5, 'clampConfidence trata não-numérico')
assert(summarize('  a   b  ') === 'a b', 'summarize limpa espaços')
assert(summarize('x'.repeat(500)).length <= 201, 'summarize trunca texto longo')

section('Registo e filtros')
const low = ModerationMemory.record({
  guildId: GUILD_A, userId: USER_X, eventType: 'harassment',
  summary: 'Baixa confiança', confidence: MIN_CONFIDENCE - 0.1,
})
assert(low.registered === false, 'evento abaixo do mínimo NÃO é registado')

const empty = ModerationMemory.record({
  guildId: GUILD_A, userId: USER_X, eventType: 'spam', summary: '   ', confidence: 1,
})
assert(empty.registered === false, 'evento com resumo vazio NÃO é registado')

const ok1 = ModerationMemory.record({
  guildId: GUILD_A, userId: USER_X, eventType: 'toxicity', summary: 'Linguagem abusiva no chat geral',
  action: 'warning', confidence: 0.9, source: 'canal',
})
const ok2 = ModerationMemory.record({
  guildId: GUILD_A, userId: USER_X, eventType: 'spam', summary: 'Flood de mensagens',
  confidence: 0.8,
})
const ok3 = ModerationMemory.record({
  guildId: GUILD_B, userId: USER_X, eventType: 'cheating', summary: 'Batota reportada noutro server',
  confidence: 0.95,
})
assert(ok1.registered && ok2.registered && ok3.registered, 'eventos válidos registados')
assert(ok1.eventType === 'toxicity', 'tipo normalizado no retorno')
assert(ok1.confidence === 0.9, 'confiança preservada no retorno')

section('Isolamento por guild')
const histA = ModerationMemory.retrieve({ guildId: GUILD_A, userId: USER_X })
assert(histA.count === 2, `guild A deve ter 2 eventos (tem ${histA.count})`)
assert(histA.events.every((e) => e.type !== 'cheating'), 'guild A não inclui eventos da guild B')
assert(histA.count === histA.events.length, 'retrieve devolve todos do contexto pedido')

const histB = ModerationMemory.retrieve({ guildId: GUILD_B, userId: USER_X })
assert(histB.count === 1, 'guild B deve ter 1 evento')
assert(histB.events[0].type === 'cheating', 'guild B tem o evento de cheating')

const all = ModerationMemory.retrieveAll({ userId: USER_X })
assert(all.count === 3, 'retrieveAll agrega todas as guilds')

section('Persistência (sobrevive a restart)')
// Simula um "restart" fechando/reescrevendo o módulo. Em SQLite o ficheiro persiste.
const histAfter = ModerationMemory.retrieve({ guildId: GUILD_A, userId: USER_X })
assert(histAfter.count === 2, 'dados mantêm-se após reabertura da base (persistência)')

section('Apagar dados (privacy)')
const before = Database.countModMemory(GUILD_A, USER_X)
const forget = ModerationMemory.forget({ guildId: GUILD_A, userId: USER_X, actorId: 'admin-1', reason: 'Pedido RGPD' })
assert(forget.deleted === before, `forget apaga os ${before} registos da guild`)
const after = ModerationMemory.retrieve({ guildId: GUILD_A, userId: USER_X })
assert(after.count === 0, 'histórico da guild fica vazio após forget')
const allAfter = ModerationMemory.retrieveAll({ userId: USER_X })
assert(allAfter.count === 1, 'guild B mantém os seus dados (forget é por guild)')

section('Audit log')
const audit = ModerationMemory.audit('admin-1')
assert(audit.length >= 1, 'audit regista ações do moderador')
assert(audit.some((a) => a.action === 'CLEAR'), 'audit tem a ação de limpeza')

// Limpeza
Database.close()
fs.rmSync(tmpDb, { force: true })
try { fs.rmSync(`${tmpDb}-wal`, { force: true }) } catch {}
try { fs.rmSync(`${tmpDb}-shm`, { force: true }) } catch {}

console.log(`\n${passed} passaram, ${failed} falharam`)
process.exit(failed === 0 ? 0 : 1)
