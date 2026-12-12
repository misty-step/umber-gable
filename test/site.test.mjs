import assert from 'node:assert/strict'
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { CSP, build } from '../scripts/build.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const list = (dir) => readdirSync(dir, { withFileTypes: true, recursive: true })
  .filter((e) => e.isFile()).map((e) => relative(dir, join(e.parentPath, e.name)).split('\\').join('/')).sort()

test('the committed dist/ is exactly a fresh build of kit/ and src/', async (t) => {
  const fresh = mkdtempSync(join(tmpdir(), 'manaburn-'))
  t.after(() => rmSync(fresh, { recursive: true, force: true }))
  await build(fresh)
  const dist = join(root, 'dist')
  assert.deepEqual(list(dist), list(fresh), 'run npm run build')
  for (const file of list(fresh)) assert.ok(readFileSync(join(dist, file)).equals(readFileSync(join(fresh, file))), `stale dist/${file}: run npm run build`)
})

test('the site publishes only public showcase assets with the strict CSP', () => {
  const dist = join(root, 'dist')
  const files = list(dist)
  assert.ok(files.includes('index.html') && files.includes('404.html'))
  for (const file of files) assert.match(file, /^(?:_headers|404\.(?:html|css)|index\.html|kit\.(?:css|mjs)|design\.mjs|skills\.mjs|inbox\.mjs|ledger\.mjs|settings\.mjs|src\/.+)$/, file)
  assert.ok(!files.some((f) => /^(?:test|intent|scripts|node_modules)\/|\.test\.|package\.json|AGENTS|README/.test(f)))
  const headers = readFileSync(join(dist, '_headers'), 'utf8')
  assert.ok(headers.startsWith(`/*\n  Content-Security-Policy: ${CSP}\n`))
  assert.match(CSP, /^default-src 'self';/)
  assert.doesNotMatch(CSP, /unsafe|\*|https?:/)
  for (const module of files.filter((f) => f.endsWith('.mjs'))) {
    assert.ok(headers.includes(`/${module}\n  Content-Type: text/javascript; charset=utf-8`), module)
  }
  // `npx wrangler deploy` serves exactly this directory, with the bespoke 404.
  const wrangler = JSON.parse(readFileSync(join(root, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, ''))
  assert.deepEqual(wrangler.assets, { directory: './dist', not_found_handling: '404-page' })
  const index = readFileSync(join(dist, 'index.html'), 'utf8')
  assert.ok(index.includes('id="kit"'), 'the site root reaches the playground at /#kit')
})
