import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
}
const port = Number(process.env.PORT ?? 4173)
createServer(async (req, res) => {
  res.setHeader('Content-Security-Policy', "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'")
  res.setHeader('X-Content-Type-Options', 'nosniff')
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  try {
    const { pathname } = new URL(req.url, 'http://preview.invalid')
    if (pathname === '/' || pathname === '/showcase') {
      res.writeHead(302, { Location: '/showcase/' }).end()
      return
    }
    const file = resolve(root, '.' + decodeURIComponent(pathname === '/showcase/' ? '/showcase/index.html' : pathname))
    const allowed = ['src', 'showcase'].some((dir) => file.startsWith(resolve(root, dir) + sep))
    const type = types[extname(file)]
    if (!allowed || !type) throw new Error('Not found')
    const info = await stat(file)
    if (!info.isFile()) throw new Error('Not found')
    res.writeHead(200, {
      'Content-Type': type,
      'Content-Length': info.size,
      'Cache-Control': 'no-cache',
    })
    if (req.method === 'HEAD') res.end()
    else createReadStream(file).on('error', () => res.destroy()).pipe(res)
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found\n')
  }
}).listen(port, '0.0.0.0', () => console.log(`Umber Gable preview serving /showcase/ on port ${port}`))
