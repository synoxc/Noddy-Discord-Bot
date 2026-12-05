import path from 'node:path'
import { createDatabaseBackup } from '../src/core/database-backup.js'

const dataDir = process.env.XPK_DATA_DIR?.trim()
const source = process.argv[2] || process.env.XPK_DB_PATH?.trim() || (dataDir ? path.join(dataDir, 'xpk-manager.sqlite') : '')
if (!source) {
  console.error('Define XPK_DATA_DIR/XPK_DB_PATH ou indica: node scripts/backup-database.js <base.sqlite> [destino.sqlite]')
  process.exit(2)
}
const backupDir = process.env.XPK_BACKUP_DIR?.trim() || (dataDir ? path.join(dataDir, 'backups') : path.resolve('backups'))
const destination = process.argv[3] || path.join(backupDir, `xpk-${new Date().toISOString().replace(/[:.]/g, '-')}.sqlite`)
const result = await createDatabaseBackup(source, destination)
console.log(`Backup consistente criado e verificado: ${result.path} (${result.integrity}).`)
