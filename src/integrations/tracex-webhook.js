import crypto from 'node:crypto'
import http from 'node:http'

const MAX_BODY_BYTES = 64 * 1024
const SIGNATURE_WINDOW_MS = 5 * 60 * 1000
const RATE_WINDOW_MS = 60 * 1000
const RATE_LIMIT = 30
const recentNonces = new Map()
const requestWindows = new Map()

export function signTraceXPayload({ timestamp, nonce, rawBody, secret }) {
  return crypto.createHmac('sha256', secret).update(`${timestamp}.${nonce}.${rawBody}`).digest('hex')
}

export function validateTraceXReport(report) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) return false
  for (const key of ['criticalCount', 'CriticalCount', 'highCount', 'HighCount']) {
    if (report[key] !== undefined && (!Number.isFinite(report[key]) || report[key] < 0 || report[key] > 1_000_000)) return false
  }
  for (const key of ['allFindings', 'AllFindings']) {
    if (report[key] !== undefined && (!Array.isArray(report[key]) || report[key].length > 2000)) return false
  }
  if (report.duration !== undefined && (typeof report.duration !== 'string' || report.duration.length > 64)) return false
  return true
}

export function verifyTraceXRequest({ timestamp, nonce, signature, rawBody, secret, now = Date.now() }) {
  if (!secret || !/^\d{10}$/.test(String(timestamp))) return false
  const timestampMs = Number(timestamp) * 1000
  if (!Number.isSafeInteger(timestampMs) || Math.abs(now - timestampMs) > SIGNATURE_WINDOW_MS) return false
  if (!/^[A-Za-z0-9_-]{16,128}$/.test(String(nonce || ''))) return false
  if (!/^[a-f0-9]{64}$/i.test(String(signature || ''))) return false

  for (const [key, expiresAt] of recentNonces) if (expiresAt <= now) recentNonces.delete(key)
  const nonceKey = `${timestamp}:${nonce}`
  if (recentNonces.has(nonceKey)) return false

  const expected = Buffer.from(signTraceXPayload({ timestamp, nonce, rawBody, secret }), 'hex')
  const received = Buffer.from(signature, 'hex')
  if (received.length !== expected.length || !crypto.timingSafeEqual(received, expected)) return false
  recentNonces.set(nonceKey, now + SIGNATURE_WINDOW_MS)
  return true
}

function allowRequest(ip, now = Date.now()) {
  const current = requestWindows.get(ip)
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    requestWindows.set(ip, { startedAt: now, count: 1 })
    return true
  }
  current.count += 1
  return current.count <= RATE_LIMIT
}

function respond(res, status, message) {
  if (res.headersSent) return
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
  res.end(JSON.stringify({ status: status < 400 ? 'success' : 'error', message }))
}

export function startTraceXWebhookListener({ port, host = '127.0.0.1', secret, sendReport, logger = console }) {
  if (!secret?.trim()) {
    logger.warn('[TRACEX WEBHOOK] Listener desativado: TRACEX_WEBHOOK_SECRET não está configurado.')
    return null
  }

  const server = http.createServer((req, res) => {
    if (req.method !== 'POST' || req.url !== '/tracex-alert') return respond(res, 404, 'Not found')
    if (!String(req.headers['content-type'] || '').toLowerCase().startsWith('application/json')) {
      return respond(res, 415, 'Unsupported media type')
    }
    if (!allowRequest(req.socket.remoteAddress || 'unknown')) return respond(res, 429, 'Rate limit exceeded')
    if (Number(req.headers['content-length']) > MAX_BODY_BYTES) {
      respond(res, 413, 'Payload too large')
      req.resume()
      return
    }

    const chunks = []
    let byteLength = 0
    let tooLarge = false
    req.on('data', (chunk) => {
      byteLength += chunk.length
      if (byteLength > MAX_BODY_BYTES) {
        tooLarge = true
        chunks.length = 0
        respond(res, 413, 'Payload too large')
        req.resume()
      } else if (!tooLarge) {
        chunks.push(chunk)
      }
    })
    req.setTimeout(10_000, () => {
      respond(res, 408, 'Request timeout')
      req.destroy()
    })
    req.on('end', async () => {
      if (tooLarge || res.writableEnded) return
      const rawBody = Buffer.concat(chunks).toString('utf8')
      const timestamp = req.headers['x-tracex-timestamp']
      const nonce = req.headers['x-tracex-nonce']
      const signature = req.headers['x-tracex-signature']
      if (!verifyTraceXRequest({ timestamp, nonce, signature, rawBody, secret })) {
        return respond(res, 401, 'Invalid authentication')
      }
      let report
      try {
        report = JSON.parse(rawBody)
      } catch {
        return respond(res, 400, 'Invalid JSON')
      }
      if (!validateTraceXReport(report)) return respond(res, 400, 'Invalid report')
      try {
        const sent = await sendReport(report)
        return sent ? respond(res, 200, 'Alert delivered') : respond(res, 503, 'No audit destination available')
      } catch (error) {
        logger.error('[TRACEX WEBHOOK] Não foi possível publicar o alerta:', error?.message || 'unknown error')
        return respond(res, 502, 'Alert delivery failed')
      }
    })
  })

  server.on('error', (error) => logger.error('[TRACEX WEBHOOK] Erro no servidor:', error.message))
  server.listen(port, host, () => logger.log(`[TRACEX WEBHOOK] Ouvindo em http://${host}:${port}/tracex-alert`))
  return server
}
