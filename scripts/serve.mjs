// Serve dist/ exactly as a static host would, with the headers from its _headers.
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { build } from './build.mjs'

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
const out = await build()
const rules = []
for (const line of (await readFile(resolve(out, '_headers'), 'utf8')).split('\n')) {
  if (!line.trim()) continue
  if (!line.startsWith(' ')) rules.push({ path: line.trim(), headers: {} })
  else {
    const [name, ...value] = line.trim().split(':')
    rules.at(-1).headers[name] = value.join(':').trim()
  }
}
const headersFor = (pathname) => Object.assign({}, ...rules
  .filter(({ path }) => path === pathname || (path.endsWith('/*') && pathname.startsWith(path.slice(0, -1))))
  .map(({ headers }) => headers))

async function send(res, file, status, pathname, head) {
  const info = await stat(file)
  res.writeHead(status, {
    'Content-Type': types[extname(file)],
    'Content-Length': info.size,
    'Cache-Control': 'no-cache',
    ...headersFor(pathname),
  })
  if (head) res.end()
  else createReadStream(file).on('error', () => res.destroy()).pipe(res)
}

const port = Number(process.env.PORT ?? 4173)
createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end()
    return
  }
  const head = req.method === 'HEAD'
  let pathname = '/'
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://preview.invalid').pathname)
    const file = resolve(out, '.' + (pathname.endsWith('/') ? pathname + 'index.html' : pathname))
    if (!file.startsWith(out + sep) || !types[extname(file)] || file.endsWith(`${sep}_headers`)) throw new Error('Not found')
    if (!(await stat(file)).isFile()) throw new Error('Not found')
    await send(res, file, 200, pathname, head)
  } catch {
    await send(res, resolve(out, '404.html'), 404, pathname, head).catch(() => res.writeHead(404).end())
  }
}).listen(port, '0.0.0.0', () => console.log(`Manaburn kit serving dist/ at /#kit on port ${port}`))
