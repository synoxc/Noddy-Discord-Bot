import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync, backup } from 'node:sqlite'

export async function createDatabaseBackup(sourcePath, destinationPath) {
  const source = path.resolve(sourcePath)
  const destination = path.resolve(destinationPath)
  if (source === destination) throw new Error('O destino do backup não pode ser a base original.')
  if (!fs.existsSync(source)) throw new Error('A base SQLite de origem não existe.')
  if (fs.existsSync(destination)) throw new Error('O destino do backup já existe; não será sobrescrito.')
  fs.mkdirSync(path.dirname(destination), { recursive: true })

  const database = new DatabaseSync(source, { readOnly: true })
  try {
    await backup(database, destination)
  } finally {
    database.close()
  }

  const copy = new DatabaseSync(destination, { readOnly: true })
  try {
    const integrity = copy.prepare('PRAGMA integrity_check').get()
    if (integrity.integrity_check !== 'ok') throw new Error('A cópia não passou a verificação de integridade.')
  } catch (error) {
    try { copy.close() } catch {}
    fs.rmSync(destination, { force: true })
    throw error
  }
  copy.close()
  return { path: destination, integrity: 'ok' }
}
