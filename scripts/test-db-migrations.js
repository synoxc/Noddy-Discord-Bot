import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { migrateDatabase } from '../src/core/database-migrations.js'

const temp = path.join(os.tmpdir(), `xpk-migration-${process.pid}-${Date.now()}.sqlite`)
const db = new DatabaseSync(temp)
try {
  db.exec(`CREATE TABLE xp (guild_id TEXT, user_id TEXT, xp INTEGER);
    CREATE TABLE voice_transcripts (guild_id TEXT, user_id TEXT, created_at INTEGER);
    CREATE TABLE tickets (guild_id TEXT, created_at INTEGER);
    CREATE TABLE giveaways (ended INTEGER, ends_at INTEGER);
    CREATE TABLE privacy_audit (guild_id TEXT, user_id TEXT, id INTEGER);
    INSERT INTO xp VALUES ('guild-a', 'user-a', 500);
    INSERT INTO voice_transcripts VALUES ('guild-a', 'user-a', 123);`)
  assert.equal(migrateDatabase(db), 2)
  assert.equal(migrateDatabase(db), 2, 'migração repetida não altera versão')
  assert.equal(db.prepare('SELECT xp FROM xp WHERE user_id = ?').get('user-a').xp, 500, 'dados XP preservados')
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM voice_transcripts').get().count, 1, 'transcrições preservadas')
  assert(db.prepare("SELECT 1 FROM sqlite_master WHERE type='index' AND name='idx_xp_guild_rank'").get(), 'índice XP criado')
  assert(db.prepare('SELECT version FROM schema_migrations ORDER BY version DESC').get().version === 2, 'versão registada')
  assert(db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='voice_retention'").get(), 'política de retenção criada')
} finally {
  db.close()
  for (const suffix of ['', '-wal', '-shm']) try { fs.unlinkSync(`${temp}${suffix}`) } catch {}
}

const brokenPath = path.join(os.tmpdir(), `xpk-migration-rollback-${process.pid}-${Date.now()}.sqlite`)
const broken = new DatabaseSync(brokenPath)
try {
  broken.exec('CREATE TABLE xp (wrong_column TEXT)')
  assert.throws(() => migrateDatabase(broken), /no such column/)
  assert.equal(broken.prepare('SELECT COUNT(*) AS count FROM schema_migrations').get().count, 0, 'falha não marca versão como aplicada')
} finally {
  broken.close()
  for (const suffix of ['', '-wal', '-shm']) try { fs.unlinkSync(`${brokenPath}${suffix}`) } catch {}
}
console.log('Migrações SQLite: dados preservados, reexecução segura e rollback testados em bases temporárias.')
