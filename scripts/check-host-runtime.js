import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import ffmpegStatic from 'ffmpeg-static'
import youtubeDl from 'youtube-dl-exec'

const run = promisify(execFile)
const errors = []
const dataDir = process.env.XPK_DATA_DIR?.trim()
const ffmpegPath = process.env.FFMPEG_PATH?.trim() || ffmpegStatic
const ytDlpPath = process.env.YOUTUBE_DL_PATH?.trim() || youtubeDl.constants.YOUTUBE_DL_PATH

if (Number(process.versions.node.split('.')[0]) !== 24) errors.push(`Node ${process.versions.node}; o projeto requer Node 24.x.`)
if (!dataDir) console.warn('XPK_DATA_DIR não definido; a SQLite usará a pasta do projeto, que pode não ser persistente no alojamento.')
else {
  try {
    fs.mkdirSync(dataDir, { recursive: true })
    const probe = path.join(dataDir, `.xpk-write-check-${process.pid}`)
    fs.writeFileSync(probe, 'ok', { flag: 'wx' })
    fs.unlinkSync(probe)
    const probeDb = path.join(dataDir, `.xpk-sqlite-check-${process.pid}.sqlite`)
    const db = new DatabaseSync(probeDb)
    db.exec('CREATE TABLE check_storage (id INTEGER PRIMARY KEY); INSERT INTO check_storage DEFAULT VALUES;')
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok')
    db.close()
    fs.rmSync(probeDb, { force: true })
    fs.rmSync(`${probeDb}-wal`, { force: true })
    fs.rmSync(`${probeDb}-shm`, { force: true })
    console.log('Pasta XPK_DATA_DIR gravável e SQLite funcional.')
  } catch (error) { errors.push(`XPK_DATA_DIR/SQLite indisponível: ${error.code || error.name}`) }
}

for (const [name, binary, args] of [['FFmpeg', ffmpegPath, ['-version']], ['yt-dlp', ytDlpPath, ['--version']]]) {
  if (!binary) { errors.push(`${name} sem binário configurado.`); continue }
  try {
    const { stdout } = await run(binary, args, { timeout: 10_000, windowsHide: true })
    console.log(`${name}: ${(stdout.split(/\r?\n/, 1)[0] || 'disponível').slice(0, 160)}`)
  } catch (error) { errors.push(`${name} indisponível ou não executável: ${error.code || error.name}`) }
}

if (errors.length) {
  for (const error of errors) console.error(`FALHA: ${error}`)
  process.exitCode = 1
} else console.log('Runtime apto para validação adicional de alojamento (não iniciou o bot).')
