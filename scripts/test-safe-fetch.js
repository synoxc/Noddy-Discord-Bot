import assert from 'node:assert/strict'
import { Readable } from 'node:stream'
import { createPinnedLookup, downloadSafeHttpsBuffer, isPublicAddress, openSafeHttpsStream, resolvePublicTarget } from '../src/core/safe-fetch.js'
import { normalizeMusicSource } from '../src/services/music-manager.js'

assert.equal(isPublicAddress('8.8.8.8'), true)
for (const ip of ['0.1.2.3', '10.0.0.1', '100.64.0.1', '127.0.0.1', '169.254.1.1', '172.20.0.1', '192.168.1.1', '198.18.0.1', '224.0.0.1', '::1', 'fc00::1', 'fe80::1', '2001:db8::1', '::ffff:127.0.0.1']) {
  assert.equal(isPublicAddress(ip), false, `${ip} bloqueado`)
}
assert.equal(isPublicAddress('2001:4860:4860::8888'), true)
assert.equal(normalizeMusicSource('valorant ost'), 'ytsearch1:valorant ost')
assert.equal(normalizeMusicSource('https://youtu.be/abc123').startsWith('https://youtu.be/'), true)
assert.throws(() => normalizeMusicSource('http://127.0.0.1/admin'), /HTTPS/)
assert.throws(() => normalizeMusicSource('https://127.0.0.1/admin'), /HTTPS/)
assert.throws(() => normalizeMusicSource('https://youtube.com.evil.example/watch?v=x'), /HTTPS/)
assert.throws(() => normalizeMusicSource('spotify:track:abc'), /Spotify/)
assert.throws(() => normalizeMusicSource('x'.repeat(501)), /500/)

const publicLookup = async () => [{ address: '8.8.8.8', family: 4 }]
const privateLookup = async () => [{ address: '8.8.8.8', family: 4 }, { address: '192.168.1.2', family: 4 }]
const target = await resolvePublicTarget('https://cdn.discordapp.com/file', { lookup: publicLookup, allowedHosts: ['cdn.discordapp.com'] })
assert.equal(target.address, '8.8.8.8', 'endereço validado e fixado para a ligação')
const pinnedLookup = createPinnedLookup(target)
await new Promise((resolve, reject) => pinnedLookup('cdn.discordapp.com', {}, (error, address, family) => {
  if (error) return reject(error)
  assert.equal(address, '8.8.8.8')
  assert.equal(family, 4)
  resolve()
}))
await assert.rejects(() => resolvePublicTarget('http://cdn.discordapp.com/file', { lookup: publicLookup }), /HTTPS/)
await assert.rejects(() => resolvePublicTarget('https://user:pass@cdn.discordapp.com/file', { lookup: publicLookup }), /HTTPS/)
await assert.rejects(() => resolvePublicTarget('https://localhost/file', { lookup: publicLookup }), /local/)
await assert.rejects(() => resolvePublicTarget('https://evil.example/file', { lookup: publicLookup, allowedHosts: ['cdn.discordapp.com'] }), /Domínio/)
await assert.rejects(() => resolvePublicTarget('https://mixed.example/file', { lookup: privateLookup }), /não público/)
await assert.rejects(() => resolvePublicTarget('https://public.example:8443/file', { lookup: publicLookup }), /Porta/)
await assert.rejects(() => resolvePublicTarget('https://timeout.example/file', { lookup: () => new Promise(() => {}), timeoutMs: 5 }), /Timeout/)

let calls = 0
const mockRequest = async (pinned, { responseStatus = 200, responseHeaders = {}, chunks = [] } = {}) => {
  calls += 1
  return {
    request: { destroy() {} },
    response: Object.assign(Readable.from(chunks), { statusCode: responseStatus, headers: responseHeaders }),
  }
}
const downloaded = await downloadSafeHttpsBuffer('https://cdn.discordapp.com/file', {
  lookup: publicLookup,
  allowedHosts: ['cdn.discordapp.com'],
  requestImpl: (pinned, options) => mockRequest(pinned, { chunks: [Buffer.from('safe')] }),
})
assert.equal(downloaded.body.toString(), 'safe')
await assert.rejects(() => downloadSafeHttpsBuffer('https://cdn.discordapp.com/file', {
  lookup: publicLookup,
  requestImpl: (pinned, options) => mockRequest(pinned, { chunks: [Buffer.alloc(9)] }),
  maxBytes: 8,
}), /limite/)
await assert.rejects(() => downloadSafeHttpsBuffer('https://cdn.discordapp.com/file', {
  lookup: publicLookup,
  requestImpl: (pinned) => mockRequest(pinned, { responseHeaders: { 'content-length': '9' } }),
  maxBytes: 8,
}), /limite/)
await assert.rejects(() => openSafeHttpsStream('https://cdn.discordapp.com/file', {
  lookup: publicLookup,
  requestImpl: (pinned, options) => mockRequest(pinned, { responseStatus: 302, responseHeaders: { location: 'http://127.0.0.1/admin' } }),
}), /HTTPS|local/)
await assert.rejects(() => openSafeHttpsStream('https://public.example/file', {
  lookup: async (host) => host === 'private.example' ? [{ address: '10.1.2.3', family: 4 }] : [{ address: '8.8.8.8', family: 4 }],
  requestImpl: (pinned) => mockRequest(pinned, { responseStatus: 302, responseHeaders: { location: 'https://private.example/admin' } }),
}), /não público/)
await assert.rejects(async () => {
  const stream = await openSafeHttpsStream('https://cdn.discordapp.com/file', {
    lookup: publicLookup,
    maxDurationMs: 10,
    requestImpl: async () => ({ request: { destroy() {} }, response: Object.assign(new Readable({ read() {} }), { statusCode: 200, headers: {} }) }),
  })
  for await (const _chunk of stream.body) {}
}, /Timeout/)
const hangingStream = await openSafeHttpsStream('https://cdn.discordapp.com/slow', {
  lookup: publicLookup,
  maxConcurrent: 1,
  maxDurationMs: 1000,
  requestImpl: async () => ({ request: { destroy() {} }, response: Object.assign(new Readable({ read() {} }), { statusCode: 200, headers: {} }) }),
})
await assert.rejects(() => openSafeHttpsStream('https://cdn.discordapp.com/second', {
  lookup: publicLookup,
  maxConcurrent: 1,
  requestImpl: (pinned) => mockRequest(pinned),
}), /simultâneos/)
await new Promise((resolve) => { hangingStream.body.once('close', resolve); hangingStream.body.destroy() })
assert(calls >= 3, 'requisições simuladas foram exercitadas sem tráfego externo')
console.log('Safe fetch: protocolos, IPs reservados, DNS pinning, redirects e limites verificados sem ligações externas.')
