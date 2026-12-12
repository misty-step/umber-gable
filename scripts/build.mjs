// Assemble the public playground as plain static files: the kit at the site
// root, the package under /src/, and a _headers file carrying the same strict
// CSP the preview server sends. Nothing else (tests, intent, scripts) ships.
import { cp, mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

export const CSP = "default-src 'self'; base-uri 'none'; object-src 'none'; form-action 'none'; frame-ancestors 'none'"
const root = fileURLToPath(new URL('../', import.meta.url))

async function files(dir) {
  const out = []
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) out.push(...await files(path))
    else out.push(path)
  }
  return out
}

export async function build(out = join(root, 'dist')) {
  await rm(out, { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await cp(join(root, 'kit'), out, { recursive: true })
  await cp(join(root, 'src'), join(out, 'src'), { recursive: true })
  const modules = (await files(out)).filter((file) => file.endsWith('.mjs'))
    .map((file) => '/' + relative(out, file).split('\\').join('/')).sort()
  const headers = [
    '/*',
    `  Content-Security-Policy: ${CSP}`,
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: no-referrer',
    ...modules.flatMap((path) => [path, '  Content-Type: text/javascript; charset=utf-8']),
    '',
  ].join('\n')
  await writeFile(join(out, '_headers'), headers)
  return out
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(`Built ${relative(root, await build()) || '.'}/`)
}
