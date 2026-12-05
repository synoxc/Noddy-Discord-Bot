import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const databasePath = path.join(os.tmpdir(), `nodi-polls-${process.pid}-${Date.now()}.sqlite`)
process.env.XPK_DB_PATH = databasePath
const { Database } = await import('../src/core/database.js')
const { buildCommunityPollPayload, createCommunityPoll } = await import('../src/services/community-poll-service.js')

try {
  const payload = createCommunityPoll({ guildId: 'guild-1', creatorId: 'user-1', question: 'Qual é o próximo evento?', options: ['Torneio', 'Noite de jogos', 'Quiz'] })
  assert.equal(payload.components[0].components.length, 3)
  const pollId = payload.components[0].components[0].data.custom_id.split(':')[1]
  Database.voteCommunityPoll(pollId, 'user-1', 0)
  Database.voteCommunityPoll(pollId, 'user-2', 1)
  Database.voteCommunityPoll(pollId, 'user-1', 2)
  const poll = Database.getCommunityPoll(pollId)
  const results = Database.getCommunityPollResults(pollId, poll.options.length)
  assert.deepEqual(results.counts, [0, 1, 1], 'Alterar o voto não deve duplicar a pessoa')
  assert.equal(results.total, 2)
  const updated = buildCommunityPollPayload(poll)
  assert.match(updated.embeds[0].data.description, /50%/)
  console.log('Comunidade: enquetes persistentes, troca de voto e interface validadas.')
} finally {
  Database.close()
  for (const suffix of ['', '-wal', '-shm']) try { fs.unlinkSync(`${databasePath}${suffix}`) } catch {}
}
