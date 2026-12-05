import { verifySignedSession } from '../services/discord-oauth.js'

export function authGuard(req, res, next) {
  const sessionCookie = req.cookies?.xpk_session || req.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!sessionCookie) {
    return res.status(401).json({ ok: false, error: 'Não autenticado. Faz login com o Discord.' })
  }

  const session = verifySignedSession(sessionCookie)
  if (!session || !session.user) {
    res.clearCookie('xpk_session')
    return res.status(401).json({ ok: false, error: 'Sessão inválida ou expirada. Faz novo login.' })
  }

  req.user = session.user
  req.accessToken = session.accessToken
  req.session = session
  next()
}
