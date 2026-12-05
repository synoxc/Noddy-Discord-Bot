import express from 'express'
import crypto from 'node:crypto'
import {
  getAuthorizationUrl,
  exchangeCodeForTokens,
  fetchUserProfile,
  createSignedSession,
  generateCsrfToken,
} from '../services/discord-oauth.js'

export const authRouter = express.Router()

function getOAuthRedirectUri(req) {
  const configuredBaseUrl = process.env.WEB_BASE_URL?.trim()
  if (configuredBaseUrl) {
    try {
      return new URL('/api/auth/callback', configuredBaseUrl).toString()
    } catch {
      throw new Error('WEB_BASE_URL inválido. Usa o endereço completo do site, incluindo https://.')
    }
  }

  const host = req.get('host')
  const protocol = req.protocol === 'https' || req.get('x-forwarded-proto') === 'https' ? 'https' : 'http'
  return `${protocol}://${host}/api/auth/callback`
}

/**
 * Inicia o fluxo OAuth2 do Discord
 */
authRouter.get('/login', (req, res) => {
  const clientId = process.env.CLIENT_ID?.trim()
  const clientSecret = process.env.CLIENT_SECRET?.trim() || process.env.DISCORD_CLIENT_SECRET?.trim()
  if (!clientId || !clientSecret) {
    return res.redirect(
      '/?auth_error=' +
        encodeURIComponent('OAuth2 não configurado: falta definir CLIENT_ID e CLIENT_SECRET no ficheiro .env.')
    )
  }

  const redirectUri = getOAuthRedirectUri(req)
  const state = crypto.randomBytes(24).toString('hex')
  res.cookie('xpk_oauth_state', state, {
    httpOnly: true,
    secure: req.secure || req.get('x-forwarded-proto') === 'https',
    sameSite: 'lax',
    maxAge: 10 * 60 * 1000,
  })
  const authUrl = getAuthorizationUrl(redirectUri, state)
  res.redirect(authUrl)
})

/**
 * Callback após autorização pelo utilizador no Discord
 */
authRouter.get('/callback', async (req, res) => {
  const { code, error, state } = req.query
  if (error || !code) {
    return res.redirect('/?auth_error=' + encodeURIComponent(error || 'Autorização cancelada.'))
  }

  const redirectUri = getOAuthRedirectUri(req)

  try {
    const expectedState = req.cookies?.xpk_oauth_state
    res.clearCookie('xpk_oauth_state')
    if (!state || !expectedState || String(state).length !== String(expectedState).length || !crypto.timingSafeEqual(Buffer.from(String(state)), Buffer.from(String(expectedState)))) {
      throw new Error('Estado OAuth inválido ou expirado.')
    }
    const tokens = await exchangeCodeForTokens(code, redirectUri)
    const profile = await fetchUserProfile(tokens.access_token)

    const sessionData = {
      user: {
        id: profile.id,
        username: profile.username,
        discriminator: profile.discriminator || '0',
        global_name: profile.global_name || profile.username,
        avatar: profile.avatar,
        email: profile.email,
      },
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token,
    }

    const sessionToken = createSignedSession(sessionData)

    res.cookie('xpk_session', sessionToken, {
      httpOnly: true,
      secure: req.secure || req.get('x-forwarded-proto') === 'https',
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    })

    res.redirect('/#dashboard')
  } catch (err) {
    console.error('[OAuth Callback] Erro:', err.message)
    res.redirect('/?auth_error=' + encodeURIComponent('Erro ao concluir autenticação com o Discord.'))
  }
})

/**
 * Termina sessão
 */
authRouter.get('/logout', (req, res) => {
  res.clearCookie('xpk_session')
  res.redirect('/')
})

authRouter.post('/logout', (req, res) => {
  res.clearCookie('xpk_session')
  res.json({ ok: true, message: 'Sessão terminada com sucesso.' })
})

/**
 * Retorna utilizador autenticado e CSRF token
 */
authRouter.get('/me', (req, res) => {
  const sessionCookie = req.cookies?.xpk_session || req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!sessionCookie) {
    return res.json({ authenticated: false })
  }

  import('../services/discord-oauth.js').then(({ verifySignedSession }) => {
    const session = verifySignedSession(sessionCookie)
    if (!session || !session.user) {
      res.clearCookie('xpk_session')
      return res.json({ authenticated: false })
    }

    const csrfToken = generateCsrfToken(session.user.id)
    res.json({
      authenticated: true,
      user: session.user,
      csrfToken,
    })
  })
})
