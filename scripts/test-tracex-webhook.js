import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import { signTraceXPayload, validateTraceXReport, verifyTraceXRequest } from '../src/integrations/tracex-webhook.js'
import { startTraceXWebhookListener } from '../src/integrations/tracex-webhook.js'

const now = Date.now()
const timestamp = String(Math.floor(now / 1000))
const nonce = crypto.randomBytes(18).toString('base64url')
const rawBody = JSON.stringify({ criticalCount: 1, highCount: 0, duration: '2s', allFindings: [] })
const secret = 'test-only-secret-not-for-production'
const signature = signTraceXPayload({ timestamp, nonce, rawBody, secret })

assert.equal(verifyTraceXRequest({ timestamp, nonce, signature, rawBody, secret, now }), true)
assert.equal(verifyTraceXRequest({ timestamp, nonce, signature, rawBody, secret, now }), false, 'nonce duplicado é rejeitado')
assert.equal(verifyTraceXRequest({ timestamp, nonce: crypto.randomBytes(18).toString('base64url'), signature, rawBody, secret, now }), false, 'assinatura incorreta é rejeitada')
assert.equal(verifyTraceXRequest({ timestamp: String(Math.floor(now / 1000) - 600), nonce: crypto.randomBytes(18).toString('base64url'), signature, rawBody, secret, now }), false, 'pedido antigo é rejeitado')
assert.equal(validateTraceXReport(JSON.parse(rawBody)), true)
assert.equal(validateTraceXReport({ criticalCount: -1 }), false)
assert.equal(validateTraceXReport({ allFindings: Array(2001).fill({}) }), false)

let delivered = 0
const logger = { warn() {}, log() {}, error() {} }
const server = startTraceXWebhookListener({
  port: 0,
  secret,
  sendReport: async () => { delivered += 1; return true },
  logger,
})
try {
  await new Promise((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })
  const address = server.address()
  const endpoint = `http://127.0.0.1:${address.port}/tracex-alert`
  const invalid = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: rawBody,
  })
  assert.equal(invalid.status, 401, 'pedido sem autenticação rejeitado')

  const validNonce = crypto.randomBytes(18).toString('base64url')
  const validTimestamp = String(Math.floor(Date.now() / 1000))
  const validSignature = signTraceXPayload({ timestamp: validTimestamp, nonce: validNonce, rawBody, secret })
  const headers = {
    'content-type': 'application/json',
    'x-tracex-timestamp': validTimestamp,
    'x-tracex-nonce': validNonce,
    'x-tracex-signature': validSignature,
  }
  const accepted = await fetch(endpoint, { method: 'POST', headers, body: rawBody })
  assert.equal(accepted.status, 200, 'pedido autenticado entregue')
  const replay = await fetch(endpoint, { method: 'POST', headers, body: rawBody })
  assert.equal(replay.status, 401, 'replay HTTP rejeitado')
  assert.equal(delivered, 1, 'apenas o payload assinado foi entregue')

  const oversized = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'content-length': String(64 * 1024 + 1) },
    body: 'x'.repeat(64 * 1024 + 1),
  }).catch(() => null)
  assert.equal(oversized?.status, 413, 'payload HTTP acima do limite rejeitado')
} finally {
  await new Promise((resolve) => server.close(resolve))
}
console.log('TraceX: autenticação, replay, timestamp, payload e HTTP local verificados.')
