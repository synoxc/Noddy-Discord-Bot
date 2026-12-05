import assert from 'node:assert/strict'
import os from 'node:os'
import path from 'node:path'
import fs from 'node:fs'

const dbPath = path.join(os.tmpdir(), `xpk-privacy-${process.pid}-${Date.now()}.sqlite`)
process.env.XPK_DB_PATH = dbPath
const { Database } = await import('../src/core/database.js')

Database.giveVoiceConsent('guild-1', 'user-1')
assert.equal(Database.hasVoiceConsent('guild-1', 'user-1'), true)
Database.revokeVoiceConsent('guild-1', 'user-1')
assert.equal(Database.hasVoiceConsent('guild-1', 'user-1'), false)

Database.giveAudioConsent('guild-1', 'user-1')
assert.equal(Database.hasAudioConsent('guild-1', 'user-1'), true)
Database.revokeAudioConsent('guild-1', 'user-1')
assert.equal(Database.hasAudioConsent('guild-1', 'user-1'), false)

Database.saveTranscript({ guildId: 'guild-1', channelId: 'voice-1', userId: 'user-1', transcript: 'private test text' })
Database.saveTranscript({ guildId: 'guild-1', channelId: 'voice-1', userId: 'user-2', transcript: 'other user data' })
assert.equal(Database.deleteOwnVoiceTranscripts('guild-1', 'user-1'), 1)
assert.equal(Database.getVoicePrivacyAudit('guild-1', 'user-1')[0].affected_rows, 1)
assert.equal(Database.deleteOwnVoiceTranscripts('guild-1', 'user-1'), 0)
assert.equal(Database.getVoicePrivacyAudit('guild-1', 'user-2').length, 0)
console.log('Privacidade: consentimentos independentes/revogáveis; eliminação própria isolada e auditada.')

for (const suffix of ['', '-wal', '-shm']) {
  try { fs.unlinkSync(`${dbPath}${suffix}`) } catch {}
}
