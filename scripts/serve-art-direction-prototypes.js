import http from 'node:http'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve('art-direction-prototypes')
const workspace = path.resolve('.')
const port = Number(process.env.PROTOTYPE_PORT || 4310)
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
}

const server = http.createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`)
    const pathname = decodeURIComponent(url.pathname)
    let target
    if (pathname.startsWith('/site novo/')) target = path.join(workspace, pathname.slice(1))
    else target = pathname === '/' ? path.join(root, 'index.html') : path.join(root, pathname.slice(1))

    const resolved = path.resolve(target)
    const allowed = resolved.startsWith(root) || resolved.startsWith(path.join(workspace, 'site novo', 'assets'))
    if (!allowed) throw Object.assign(new Error('Forbidden'), { status: 403 })

    const body = await fs.readFile(resolved)
    response.writeHead(200, {
      'content-type': mime[path.extname(resolved).toLowerCase()] || 'application/octet-stream',
      'cache-control': 'no-store',
    })
    response.end(body)
  } catch (error) {
    response.writeHead(error.status || 404, { 'content-type': 'text/plain; charset=utf-8' })
    response.end(error.status === 403 ? 'Forbidden' : 'Not found')
  }
})

server.listen(port, '127.0.0.1', () => {
  console.log(`Protótipos Noddy: http://127.0.0.1:${port}`)
})
