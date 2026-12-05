const migrations = [
  {
    version: 1,
    name: 'privacy_audit_and_indexes',
    up(db) {
      db.exec(`CREATE TABLE IF NOT EXISTS privacy_audit (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        guild_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        action TEXT NOT NULL,
        affected_rows INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL
      )`)
      const tables = new Set(db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map((row) => row.name))
      const indexes = [
        ['xp', 'CREATE INDEX IF NOT EXISTS idx_xp_guild_rank ON xp(guild_id, xp DESC, user_id)'],
        ['voice_transcripts', 'CREATE INDEX IF NOT EXISTS idx_voice_transcripts_owner ON voice_transcripts(guild_id, user_id, created_at DESC)'],
        ['tickets', 'CREATE INDEX IF NOT EXISTS idx_tickets_guild_created ON tickets(guild_id, created_at DESC)'],
        ['giveaways', 'CREATE INDEX IF NOT EXISTS idx_giveaways_due ON giveaways(ended, ends_at)'],
      ]
      for (const [table, sql] of indexes) if (tables.has(table)) db.exec(sql)
      if (tables.has('privacy_audit')) db.exec('CREATE INDEX IF NOT EXISTS idx_privacy_audit_owner ON privacy_audit(guild_id, user_id, id DESC)')
    },
  },
  {
    version: 2,
    name: 'configurable_voice_retention',
    up(db) {
      db.exec(`CREATE TABLE IF NOT EXISTS voice_retention (
        guild_id TEXT PRIMARY KEY,
        retention_days INTEGER NOT NULL CHECK (retention_days BETWEEN 1 AND 365),
        updated_by TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`)
    },
  },
]

export function migrateDatabase(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    applied_at INTEGER NOT NULL
  )`)
  let current = db.prepare('SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations').get().version
  for (const migration of migrations) {
    if (migration.version <= current) continue
    if (migration.version !== current + 1) throw new Error(`Migração fora de sequência: ${migration.version}`)
    db.exec('BEGIN IMMEDIATE')
    try {
      migration.up(db)
      db.prepare('INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)')
        .run(migration.version, migration.name, Date.now())
      db.exec('COMMIT')
      current = migration.version
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }
  return current
}

export const databaseMigrationVersions = migrations.map(({ version, name }) => ({ version, name }))
