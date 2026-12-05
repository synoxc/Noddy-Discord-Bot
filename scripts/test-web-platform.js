import assert from 'node:assert/strict'
import http from 'node:http'
import { createWebApp } from '../src/web/server.js'
import {
  createSignedSession,
  verifySignedSession,
  generateCsrfToken,
  verifyCsrfToken,
  hasGuildManagePermission,
} from '../src/web/services/discord-oauth.js'

async function request(server, path, options = {}) {
  const addr = server.address()
  const port = addr.port
  return new Promise((resolve, reject) => {
    const req = http.request(
      `http://127.0.0.1:${port}${path}`,
      {
        method: options.method || 'GET',
        headers: options.headers || {},
      },
      (res) => {
        let body = ''
        res.on('data', (chunk) => (body += chunk))
        res.on('end', () => {
          let json = null
          try {
            json = JSON.parse(body)
          } catch {}
          resolve({ status: res.statusCode, headers: res.headers, body, json })
        })
      }
    )
    req.on('error', reject)
    if (options.body) {
      req.write(typeof options.body === 'string' ? options.body : JSON.stringify(options.body))
    }
    req.end()
  })
}

async function run() {
  console.log('🧪 A testar a Plataforma Web do XPK Bot...')

  // 1. Testes de Unidade de Criptografia e HMAC Session Tokens
  console.log('  [1/4] Testes de Cripto & HMAC Session Tokens...')
  const fakeUser = { id: '999888777', username: 'TesterXPK', avatar: null }
  const fakeToken = { access_token: 'fake_discord_access_token' }
  const sessionString = createSignedSession({ user: fakeUser, token: fakeToken })
  assert.ok(sessionString, 'Token de sessão gerado com sucesso')

  const parsedSession = verifySignedSession(sessionString)
  assert.ok(parsedSession, 'Token de sessão HMAC verificado e válido')
  assert.equal(parsedSession.user.id, fakeUser.id)
  assert.equal(parsedSession.user.username, fakeUser.username)

  const tamperedSession = sessionString.slice(0, -4) + 'abcd'
  assert.equal(verifySignedSession(tamperedSession), null, 'Sessão adulterada deve falhar')

  // 2. Testes de CSRF Token Double-Submit
  console.log('  [2/4] Testes de CSRF Tokens...')
  const csrf = generateCsrfToken(fakeUser.id)
  assert.ok(csrf, 'CSRF token gerado a partir do userId')
  assert.equal(verifyCsrfToken(fakeUser.id, csrf), true, 'CSRF token validado')
  assert.equal(verifyCsrfToken(fakeUser.id, 'invalid_csrf'), false, 'CSRF token inválido rejeitado')
  assert.equal(verifyCsrfToken('outrouser', csrf), false, 'CSRF de outro utilizador rejeitado')

  // 3. Permissões de Servidor Discord (ADMINISTRATOR=0x8, MANAGE_GUILD=0x20)
  console.log('  [3/4] Teste de permissões de gestão do servidor...')
  assert.equal(hasGuildManagePermission({ permissions: '8' }), true, 'Admin direto tem permissão')
  assert.equal(hasGuildManagePermission({ permissions: '32' }), true, 'ManageGuild tem permissão')
  assert.equal(hasGuildManagePermission({ permissions: '40' }), true, 'Admin + ManageGuild tem permissão')
  assert.equal(hasGuildManagePermission({ owner: true, permissions: '0' }), true, 'Owner do servidor tem permissão total')
  assert.equal(hasGuildManagePermission({ permissions: '2048' }), false, 'Apenas permissão de mensagens não tem permissão de dashboard')

  // 4. Testes de Integração HTTP no Express Server
  console.log('  [4/4] Teste de rotas HTTP do Express & SPA fallback...')
  const app = createWebApp()
  const server = app.listen(0) // Porta aleatória livre

  try {
    // 4.1 Stats públicas
    const statsRes = await request(server, '/api/stats/public')
    assert.equal(statsRes.status, 200, 'Endpoint de estatísticas públicas deve retornar 200')
    assert.equal(statsRes.json.ok, true, 'Resposta deve conter ok: true')
    assert.ok(typeof statsRes.json.stats.activeMembers === 'number', 'Deve retornar contagem de activeMembers')
    assert.equal(statsRes.json.stats.commandsAvailable, 10, 'Deve conter 10 centros de comando')
    assert.equal(statsRes.json.stats.actionsAvailable, 74, 'Deve conter 74 ações publicadas')
    assert.equal(statsRes.json.stats.modulesOnline, 11, 'Deve conter 11 módulos')

    // 4.2 Status de autenticação não autenticado
    const authMeRes = await request(server, '/api/auth/me')
    assert.equal(authMeRes.status, 200, 'Endpoint /api/auth/me retorna 200 com estado')
    assert.equal(authMeRes.json.authenticated, false, 'Deve reportar não autenticado')

    // 4.3 Rota protegida sem autenticação retorna 401
    const guildsRes = await request(server, '/api/guilds')
    assert.equal(guildsRes.status, 401, 'Endpoint protegido sem sessão deve retornar 401')

    // 4.4 SPA Fallback (retorna HTML da landing/dashboard)
    const spaRes = await request(server, '/dashboard')
    assert.equal(spaRes.status, 200, 'SPA fallback deve servir HTML em rotas não-API')
    assert.ok(spaRes.body.includes('Noddy'), 'HTML deve conter a marca Noddy')

    console.log('✅ Todos os testes da plataforma web passaram com sucesso!')
  } finally {
    server.close()
  }
}

run().catch((err) => {
  console.error('❌ Falha nos testes da plataforma web:', err)
  process.exit(1)
})
