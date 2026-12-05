import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { DatabaseSync } from 'node:sqlite'
import { migrateDatabase } from '../src/core/database-migrations.js'

const dbPath = path.join(os.tmpdir(), `xpk-retention-${process.pid}-${Date.now()}.sqlite`)
const now = Date.now()
const db = new DatabaseSync(dbPath)
db.exec(`CREATE TABLE voice_transcripts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  guild_id TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  transcript TEXT NOT NULL,
  created_at INTEGER NOT NULL
)`)
migrateDatabase(db)
db.close()
process.env.XPK_DB_PATH = dbPath
const { Database } = await import('../src/core/database.js')
const { runVoiceRetentionSweep } = await import('../src/services/voice-retention-service.js')

try {
  Database.saveTranscript({ guildId: 'guild-a', channelId: 'voice', userId: 'user-a', transcript: 'old private text' })
  const oldTime = now - 31 * 24 * 60 * 60 * 1000
  // Ajustar o registo de teste para a data de retenção pretendida.
  const mutable = new DatabaseSync(dbPath)
  mutable.prepare('UPDATE voice_transcripts SET created_at = ? WHERE user_id = ?').run(oldTime, 'user-a')
  mutable.close()
  Database.saveTranscript({ guildId: 'guild-a', channelId: 'voice', userId: 'user-a', transcript: 'recent private text' })
  Database.saveTranscript({ guildId: 'guild-b', channelId: 'voice', userId: 'user-b', transcript: 'other guild text' })

  assert.deepEqual(runVoiceRetentionSweep({ now }), { disabled: false, guilds: 0, pruned: 0 }, 'sem políticas nada é apagado')
  Database.setVoiceRetentionDays('guild-a', 30, 'admin-a')
  const result = runVoiceRetentionSweep({ now })
  assert.equal(result.pruned, 1)
  assert.equal(Database.countVoiceTranscripts('guild-a', 'user-a'), 1, 'transcrição recente mantida')
  assert.equal(Database.countVoiceTranscripts('guild-b', 'user-b'), 1, 'outra guild isolada')
  assert.equal(Database.getVoicePrivacyAudit('guild-a', 'system')[0].action, 'voice_retention_pruned')
  assert.equal(Database.getVoicePrivacyAudit('guild-a', 'system')[0].affected_rows, 1)

  Database.disableVoiceRetention('guild-a', 'admin-a')
  assert.equal(runVoiceRetentionSweep({ now }).pruned, 0, 'política desativada não elimina dados')
  assert.throws(() => Database.setVoiceRetentionDays('guild-a', 366, 'admin-a'), /1 e 365/)
} finally {
  Database.close()
  for (const suffix of ['', '-wal', '-shm']) try { fs.unlinkSync(`${dbPath}${suffix}`) } catch {}
}
console.log('Retenção: desligada por omissão, configurável por guild, auditada e isolada; testes em SQLite temporária.')
