import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { migrateDatabase, databaseMigrationVersions } from '../src/core/database-migrations.js'
import { createDatabaseBackup } from '../src/core/database-backup.js'

const args = process.argv.slice(2)
const valueAfter = (flag) => args[args.indexOf(flag) + 1]
const databasePath = valueAfter('--database')
const apply = args.includes('--apply')
if (!databasePath) {
  console.error('Uso: node scripts/migrate-database.js --database <cópia.sqlite> [--apply]')
  process.exit(2)
}

const target = path.resolve(databasePath)
if (!apply) {
  console.log(`Modo de leitura: planeadas ${databaseMigrationVersions.length} migrações para ${target}. Acrescenta --apply apenas numa cópia validada.`)
  process.exit(0)
}

const backupPath = `${target}.pre-migration-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`
await createDatabaseBackup(target, backupPath)
const database = new DatabaseSync(target)
try {
  const version = migrateDatabase(database)
  const integrity = database.prepare('PRAGMA integrity_check').get().integrity_check
  if (integrity !== 'ok') throw new Error('A base após a migração falhou integrity_check.')
  console.log(`Migração concluída até à versão ${version}; backup validado em ${backupPath}.`)
} finally {
  database.close()
}
