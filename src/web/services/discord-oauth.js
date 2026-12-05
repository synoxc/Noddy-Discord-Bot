import crypto from 'node:crypto'

const DISCORD_API = 'https://discord.com/api/v10'

const CLIENT_ID = process.env.CLIENT_ID?.trim() || ''
const CLIENT_SECRET = process.env.CLIENT_SECRET?.trim() || process.env.DISCORD_CLIENT_SECRET?.trim() || ''
const configuredSessionSecret = process.env.SESSION_SECRET?.trim() || process.env.TRACEX_WEBHOOK_SECRET?.trim()
const SESSION_SECRET = configuredSessionSecret || crypto.randomBytes(32).toString('hex')
const SESSION_KEY = crypto.createHash('sha256').update(SESSION_SECRET).digest()
if (!configuredSessionSecret && process.env.NODE_ENV !== 'test') {
  console.warn('[Web Security] SESSION_SECRET não definido; foi criado um segredo temporário. As sessões expiram quando o processo reinicia.')
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''))
  const b = Buffer.from(String(right || ''))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

// Bit flags do Discord
const PERMS = {
  ADMINISTRATOR: 0x8n,
  MANAGE_GUILD: 0x20n,
  MANAGE_CHANNELS: 0x10n,
  MANAGE_ROLES: 0x10000000n,
}

/**
 * Gera URL de autenticação OAuth2 do Discord
 */
export function getAuthorizationUrl(redirectUri, state) {
  const params = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'identify guilds email',
    state: state || crypto.randomBytes(16).toString('hex'),
    prompt: 'consent',
  })
  return `https://discord.com/oauth2/authorize?${params.toString()}`
}

/**
 * Troca código de autorização por tokens de acesso
 */
export async function exchangeCodeForTokens(code, redirectUri) {
  if (!CLIENT_ID || !CLIENT_SECRET) {
    throw new Error('CLIENT_ID ou CLIENT_SECRET não configurados no ambiente (.env).')
  }

  const body = new URLSearchParams({
    client_id: CLIENT_ID,
    client_secret: CLIENT_SECRET,
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
  })

  const res = await fetch(`${DISCORD_API}/oauth2/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  })

  if (!res.ok) {
    const errText = await res.text()
    throw new Error(`Falha ao trocar código OAuth2 (${res.status}): ${errText}`)
  }

  return res.json()
}

/**
 * Obtém perfil do utilizador autenticado (@me)
 */
export async function fetchUserProfile(accessToken) {
  const res = await fetch(`${DISCORD_API}/users/@me`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error(`Falha ao carregar perfil do utilizador (${res.status})`)
  return res.json()
}

/**
 * Obtém lista de servidores do utilizador
 */
export async function fetchUserGuilds(accessToken) {
  const res = await fetch(`${DISCORD_API}/users/@me/guilds`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (!res.ok) throw new Error(`Falha ao carregar servidores do utilizador (${res.status})`)
  return res.json()
}

/**
 * Verifica se utilizador tem permissões de gestão no servidor
 */
export function hasGuildManagePermission(guild) {
  if (!guild) return false
  if (guild.owner === true) return true
  try {
    const perms = BigInt(guild.permissions || 0)
    return (perms & PERMS.ADMINISTRATOR) !== 0n || (perms & PERMS.MANAGE_GUILD) !== 0n
  } catch {
    return false
  }
}

/**
 * Assina e serializa sessão segura
 */
export function createSignedSession(data, maxAgeMs = 7 * 24 * 60 * 60 * 1000) {
  const payload = {
    ...data,
    exp: Date.now() + maxAgeMs,
  }
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', SESSION_KEY, iv)
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()])
  const serialized = Buffer.from(JSON.stringify({
    v: 2,
    i: iv.toString('base64url'),
    c: ciphertext.toString('base64url'),
    t: cipher.getAuthTag().toString('base64url'),
  })).toString('base64url')
  const hmac = crypto.createHmac('sha256', SESSION_SECRET).update(serialized).digest('base64url')
  return `${serialized}.${hmac}`
}

/**
 * Valida e descodifica sessão segura
 */
export function verifySignedSession(token) {
  if (!token || typeof token !== 'string') return null
  const [serialized, signature] = token.split('.')
  if (!serialized || !signature) return null

  const expectedHmac = crypto.createHmac('sha256', SESSION_SECRET).update(serialized).digest('base64url')
  if (!safeEqual(signature, expectedHmac)) {
    return null
  }

  try {
    const envelope = JSON.parse(Buffer.from(serialized, 'base64url').toString('utf8'))
    if (envelope.v !== 2 || !envelope.i || !envelope.c || !envelope.t) return null
    const decipher = crypto.createDecipheriv('aes-256-gcm', SESSION_KEY, Buffer.from(envelope.i, 'base64url'))
    decipher.setAuthTag(Buffer.from(envelope.t, 'base64url'))
    const payload = JSON.parse(Buffer.concat([
      decipher.update(Buffer.from(envelope.c, 'base64url')),
      decipher.final(),
    ]).toString('utf8'))
    if (payload.exp && Date.now() > payload.exp) {
      return null // Expirado
    }
    return payload
  } catch {
    return null
  }
}

/**
 * Gera token CSRF para a sessão
 */
export function generateCsrfToken(userId) {
  const random = crypto.randomBytes(16).toString('hex')
  const hmac = crypto.createHmac('sha256', SESSION_SECRET).update(`${userId}:${random}`).digest('hex')
  return `${random}:${hmac}`
}

export function verifyCsrfToken(userId, token) {
  if (!token || typeof token !== 'string') return false
  const [random, hmac] = token.split(':')
  if (!random || !hmac) return false
  const expectedHmac = crypto.createHmac('sha256', SESSION_SECRET).update(`${userId}:${random}`).digest('hex')
  return safeEqual(hmac, expectedHmac)
}
