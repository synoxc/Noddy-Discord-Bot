import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { createDatabaseBackup } from '../src/core/database-backup.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'xpk-backup-'))
const source = path.join(dir, 'source.sqlite')
const backup = path.join(dir, 'backup.sqlite')
const restored = path.join(dir, 'restored.sqlite')
const db = new DatabaseSync(source)
db.exec('CREATE TABLE preserved (id INTEGER PRIMARY KEY, value TEXT); INSERT INTO preserved(value) VALUES (\'kept\')')
db.close()

try {
  assert.equal((await createDatabaseBackup(source, backup)).integrity, 'ok')
  assert.equal((await createDatabaseBackup(backup, restored)).integrity, 'ok', 'backup reaberto e copiado para simular restauro')
  for (const file of [source, backup, restored]) {
    const check = new DatabaseSync(file, { readOnly: true })
    assert.equal(check.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    assert.equal(check.prepare('SELECT value FROM preserved').get().value, 'kept')
    check.close()
  }
  await assert.rejects(() => createDatabaseBackup(source, backup), /já existe/)
  await assert.rejects(() => createDatabaseBackup(source, source), /não pode ser a base original/)
} finally {
  for (const file of [source, backup, restored]) for (const suffix of ['', '-wal', '-shm']) try { fs.unlinkSync(`${file}${suffix}`) } catch {}
  fs.rmSync(dir, { recursive: true, force: true })
}
console.log('Backups SQLite: consistência, integridade, reabertura/restauro e proteção contra sobrescrita testados.')
