import { verifyCsrfToken } from '../services/discord-oauth.js'

export function csrfGuard(req, res, next) {
  // Apenas métodos de mutação exigem validação CSRF
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
    return next()
  }

  const token = req.headers['x-csrf-token'] || req.body?._csrf
  const userId = req.user?.id

  if (!userId || !token || !verifyCsrfToken(userId, token)) {
    return res.status(403).json({
      ok: false,
      error: 'Falha de validação CSRF. Por favor recarrega a página.',
    })
  }

  next()
}
