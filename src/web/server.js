import 'dotenv/config'
import express from 'express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { authRouter } from './routes/auth.js'
import { statsRouter } from './routes/stats.js'
import { guildsRouter } from './routes/guilds.js'
import { apiModulesRouter } from './routes/api-modules.js'
import { rateLimiter } from './middleware/rate-limiter.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
// O frontend atual foi preservado em "site antigo". O servidor entrega apenas
// o novo produto web, sem afetar as rotas de API nem o bot Discord.
const publicDir = path.resolve(__dirname, '..', '..', 'site novo')

export function createWebApp(discordClient = null) {
  const app = express()

  app.set('trust proxy', 1)

  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    res.setHeader('Permissions-Policy', 'camera=(), geolocation=(), payment=()')
    if (req.secure || req.get('x-forwarded-proto') === 'https') res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
    next()
  })

  // Middlewares essenciais
  const configuredOrigin = (() => { try { return process.env.WEB_BASE_URL ? new URL(process.env.WEB_BASE_URL).origin : null } catch { return null } })()
  app.use(cors({
    credentials: true,
    origin(origin, callback) {
      if (!origin) return callback(null, true)
      try {
        const parsed = new URL(origin)
        const local = ['localhost', '127.0.0.1', '::1'].includes(parsed.hostname)
        return callback(null, local || Boolean(configuredOrigin && origin === configuredOrigin))
      } catch {
        return callback(null, false)
      }
    },
  }))
  app.use(cookieParser())
  app.use(express.json())
  app.use(express.urlencoded({ extended: true }))

  // Rate Limiting global para rotas de API
  app.use('/api', rateLimiter({ maxRequests: 200, windowMs: 60 * 1000 }))

  app.get('/api/health', (req, res) => res.json({
    ok: true,
    service: 'noddy',
    uptimeSeconds: Math.floor(process.uptime()),
    discordReady: Boolean(discordClient?.isReady?.()),
    timestamp: Date.now(),
  }))

  // Anexa instância do bot se disponível
  if (discordClient) {
    app.use((req, res, next) => {
      req.discordClient = discordClient
      next()
    })
  }

  // Rotas de API
  app.use('/api/auth', authRouter)
  app.use('/api/stats', statsRouter)
  app.use('/api/guilds', guildsRouter)
  app.use('/api/guilds', apiModulesRouter)

  // Servir ficheiros estáticos da aplicação web
  app.use(express.static(publicDir))

  // Fallback SPA para navegação client-side (compatível com Express v5 path-to-regexp)
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next()
    if (req.path.startsWith('/api/')) {
      return res.status(404).json({ ok: false, error: 'Endpoint da API não encontrado.' })
    }
    res.sendFile(path.join(publicDir, 'index.html'))
  })

  // Gestor global de erros
  app.use((err, req, res, next) => {
    console.error('[Web Error]', err)
    res.status(err.status || 500).json({
      ok: false,
      error: err.message || 'Erro interno no servidor web.',
    })
  })

  return app
}

export function startWebServer(port = process.env.PORT || process.env.WEB_PORT || 3000, discordClient = null) {
  const app = createWebApp(discordClient)
  return new Promise((resolve) => {
    const server = app.listen(port, () => {
      console.log(`🌐 [Noddy Web] Online e disponível em http://localhost:${port}`)
      resolve(server)
    })
  })
}

// Se executado diretamente como processo standalone
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const port = process.env.PORT || process.env.WEB_PORT || 3000
  startWebServer(port)
}
