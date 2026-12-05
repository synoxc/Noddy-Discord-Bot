import dns from 'node:dns/promises'
import https from 'node:https'
import net from 'node:net'
import { Transform } from 'node:stream'

const deniedV4 = new net.BlockList()
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
  ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
  ['192.88.99.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24],
  ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
]) deniedV4.addSubnet(address, prefix, 'ipv4')

const globalV6 = new net.BlockList()
globalV6.addSubnet('2000::', 3, 'ipv6')
const deniedV6 = new net.BlockList()
for (const [address, prefix] of [
  ['2001::', 23], ['2001:2::', 48], ['2001:10::', 28], ['2001:20::', 28], ['2001:db8::', 32], ['2002::', 16], ['3fff::', 20],
  ['64:ff9b::', 96], ['64:ff9b:1::', 48], ['100::', 64], ['fc00::', 7],
  ['fe80::', 10], ['ff00::', 8],
]) deniedV6.addSubnet(address, prefix, 'ipv6')
let activeSafeFetches = 0

export function isPublicAddress(address) {
  const version = net.isIP(address)
  if (version === 4) return !deniedV4.check(address, 'ipv4')
  if (version !== 6) return false
  const mapped = address.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i)
  if (mapped) return isPublicAddress(mapped[1])
  return globalV6.check(address, 'ipv6') && !deniedV6.check(address, 'ipv6')
}

function normalizeHostname(hostname) {
  return String(hostname || '').replace(/^\[|\]$/g, '').toLowerCase().replace(/\.$/, '')
}

function withTimeout(promise, timeoutMs, message) {
  let timer
  return Promise.race([
    promise,
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(message)), timeoutMs) }),
  ]).finally(() => clearTimeout(timer))
}

export async function resolvePublicTarget(input, { lookup = dns.lookup, timeoutMs = 3000, allowedHosts } = {}) {
  let url
  try { url = new URL(input) } catch { throw new Error('URL inválido.') }
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Só são aceites URLs HTTPS sem credenciais.')
  const hostname = normalizeHostname(url.hostname)
  if (url.port && url.port !== '443') throw new Error('Porta HTTPS não permitida.')
  if (!hostname || hostname === 'localhost' || hostname.endsWith('.localhost') || hostname.endsWith('.local')) {
    throw new Error('Destino local não permitido.')
  }
  if (allowedHosts?.length && !allowedHosts.some((entry) => hostname === entry || hostname.endsWith(`.${entry}`))) {
    throw new Error('Domínio não autorizado.')
  }

  const literalVersion = net.isIP(hostname)
  let addresses
  if (literalVersion) addresses = [{ address: hostname, family: literalVersion }]
  else {
    addresses = await withTimeout(lookup(hostname, { all: true, verbatim: true }), timeoutMs, 'Timeout ao resolver o destino.')
  }
  if (!Array.isArray(addresses) || !addresses.length || addresses.some(({ address }) => !isPublicAddress(address))) {
    throw new Error('O domínio resolve para um endereço não público.')
  }
  return { url, hostname, address: addresses[0].address, family: addresses[0].family }
}

function requestPinned(target, { timeoutMs, headers = {} }) {
  return new Promise((resolve, reject) => {
    let settled = false
    const request = https.request(target.url, {
      method: 'GET',
      headers,
      lookup: createPinnedLookup(target),
    }, (response) => {
      settled = true
      resolve({ request, response })
    })
    request.setTimeout(timeoutMs, () => request.destroy(new Error('Timeout ao obter conteúdo remoto.')))
    request.once('error', (error) => { if (!settled) reject(error) })
    request.end()
  })
}

export function createPinnedLookup(target) {
  return (_hostname, options, callback) => {
    if (options?.all) callback(null, [{ address: target.address, family: target.family }])
    else callback(null, target.address, target.family)
  }
}

export async function openSafeHttpsStream(input, {
  maxBytes = 8 * 1024 * 1024,
  timeoutMs = 15_000,
  maxDurationMs = timeoutMs,
  maxRedirects = 3,
  allowedHosts,
  lookup = dns.lookup,
  headers,
  requestImpl = requestPinned,
  maxConcurrent = 8,
} = {}) {
  const concurrencyLimit = Math.max(1, Math.min(16, Number(maxConcurrent) || 8))
  if (activeSafeFetches >= concurrencyLimit) throw new Error('Limite de downloads simultâneos atingido.')
  activeSafeFetches += 1
  let released = false
  const release = () => {
    if (released) return
    released = true
    activeSafeFetches = Math.max(0, activeSafeFetches - 1)
  }
  try {
  const deadline = Date.now() + timeoutMs
  let currentUrl = input
  for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount += 1) {
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new Error('Timeout ao obter conteúdo remoto.')
    const target = await resolvePublicTarget(currentUrl, { lookup, timeoutMs: Math.min(remaining, 3000), allowedHosts })
    const { request, response } = await requestImpl(target, { timeoutMs: remaining, headers })
    const location = response.headers.location
    if ([301, 302, 303, 307, 308].includes(response.statusCode) && location) {
      response.resume()
      if (redirectCount === maxRedirects) throw new Error('Demasiados redirecionamentos.')
      currentUrl = new URL(location, target.url).toString()
      continue
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      response.resume()
      request.destroy()
      throw new Error(`O servidor remoto respondeu com HTTP ${response.statusCode}.`)
    }
    const declaredSize = Number(response.headers['content-length'])
    if (Number.isFinite(declaredSize) && declaredSize > maxBytes) {
      response.destroy()
      request.destroy()
      throw new Error('O ficheiro excede o limite permitido.')
    }

    let bytes = 0
    const limiter = new Transform({
      transform(chunk, _encoding, callback) {
        bytes += chunk.length
        if (bytes > maxBytes) callback(new Error('O ficheiro excede o limite permitido.'))
        else callback(null, chunk)
      },
    })
    response.once('error', (error) => limiter.destroy(error))
    response.once('aborted', () => limiter.destroy(new Error('Transferência interrompida.')))
    response.pipe(limiter)
    const durationTimer = setTimeout(() => {
      const error = new Error('Timeout ao receber o conteúdo remoto.')
      response.destroy(error)
      limiter.destroy(error)
      request.destroy(error)
    }, maxDurationMs)
    limiter.once('close', () => clearTimeout(durationTimer))
    limiter.once('close', release)
    return { body: limiter, headers: response.headers, statusCode: response.statusCode, url: target.url }
  }
  throw new Error('Não foi possível obter o conteúdo remoto.')
  } catch (error) {
    release()
    throw error
  }
}

export async function downloadSafeHttpsBuffer(input, options = {}) {
  const { body, headers, statusCode, url } = await openSafeHttpsStream(input, options)
  const chunks = []
  for await (const chunk of body) chunks.push(chunk)
  return { body: Buffer.concat(chunks), headers, statusCode, url }
}
