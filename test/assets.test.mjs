import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const root = fileURLToPath(new URL('../', import.meta.url))
const read = (file) => readFileSync(join(root, file), 'utf8')
const tokens = JSON.parse(read('src/tokens.json'))
const css = read('src/manaburn.css')

const colors = {
  light: {
    canvas: '#ECE7DB', surface: '#F3EFE5', ink: '#1B1A16', muted: '#5E5A4F',
    line: '#1B1A1626', accent: '#D23F1E', 'accent-text': '#BB381B', 'cta-bg': '#1B1A16', 'cta-fg': '#F3EFE5',
  },
  dark: {
    canvas: '#0E1115', surface: '#13171C', ink: '#ECE8DE', muted: '#9AA2AB',
    line: '#ECE8DE1F', accent: '#E85B3A', 'accent-text': '#E85B3A', 'accent-secondary': '#7EA2FF', 'cta-bg': '#ECE8DE', 'cta-fg': '#0E1115',
  },
}

test('the exact intent palette is represented in both JSON and CSS', () => {
  assert.deepEqual(tokens.colors, colors)
  for (const [role, dark] of Object.entries(colors.dark)) {
    const light = colors.light[role] ?? colors.light.accent
    assert.ok(css.includes(`--mb-${role}: light-dark(${light}, ${dark});`), role)
  }
  assert.match(css, /:root\s*\{\s*color-scheme: light dark;/)
  for (const mode of ['light', 'dark']) assert.ok(css.includes(`:root[data-mb-theme='${mode}'] { color-scheme: ${mode}; }`))
})

test('type, spacing, radius, motion and theme roles are complete and agree with CSS', () => {
  assert.deepEqual(tokens.typography, {
    display: { fontFamily: 'Instrument Serif', fontWeight: 400, lineHeight: 0.96, letterSpacing: '-0.015em' },
    body: { fontFamily: 'IBM Plex Sans', fontWeight: 400, lineHeight: 1.55 },
    mono: { fontFamily: 'IBM Plex Mono', fontWeight: 400, lineHeight: 1.45, fontVariantNumeric: 'tabular-nums' },
    scale: 1,
    roleScale: { display: 1, body: 1, meta: 1 },
    tracking: { body: '0em', meta: '0em' },
  })
  assert.deepEqual(tokens.spacing, {
    scale: { 1: '4px', 2: '8px', 3: '12px', 4: '16px', 5: '20px', 6: '24px', 8: '32px', 12: '48px' },
    gutter: 'clamp(20px, 3.4vw, 48px)', tap: '44px', hairline: '1px', measure: '68ch', pad: '20px', row: '44px',
  })
  assert.equal(tokens.elevation, 'none')
  assert.ok(css.includes('--mb-shadow: none;'))
  for (const role of ['measure', 'pad', 'row']) assert.ok(css.includes(`--mb-${role}: ${tokens.spacing[role]};`), role)
  for (const [role, value] of Object.entries(tokens.typography.roleScale)) assert.ok(css.includes(`--mb-${role}-scale: ${value};`), role)
  for (const [role, value] of Object.entries(tokens.typography.tracking)) assert.ok(css.includes(`--mb-${role}-tracking: ${value};`), role)
  assert.deepEqual(tokens.radii, { card: '16px', drawer: '20px', pill: '9999px' })
  assert.deepEqual(tokens.motion, {
    duration: { tint: '120ms', press: '160ms', lift: '220ms', drawer: '280ms' },
    easing: { out: [0.23, 1, 0.32, 1], drawer: [0.32, 0.72, 0, 1] },
    springs: {
      substepHz: 240, settleThreshold: .02, pointer: { k: 90, c: 17 }, presence: { k: 40, c: 12 },
      segment: { leadingK: 520, trailingK: 260, dampingRatio: .78 },
    },
    pressScale: .97,
  })
  assert.deepEqual(tokens.field, { textures: ['halftone', 'dots', 'hatch', 'off'], default: 'halftone', intensity: 1, cell: '12px', dot: 1 })
  assert.ok(css.includes(`--mb-field-cell: ${tokens.field.cell};`) && css.includes(`--mb-field-dot: ${tokens.field.dot};`))
  assert.ok(css.includes(`--mb-type-scale: ${tokens.typography.scale};`))
  assert.ok(css.includes(`--mb-press-scale: ${tokens.motion.pressScale};`))
  assert.ok(css.includes(`--mb-field-intensity: ${tokens.field.intensity};`))
  assert.deepEqual(tokens.theme, { default: 'system', supports: ['system', 'light', 'dark'], liveSystemUpdates: true, fouc: false })
  for (const [kind, type] of Object.entries(tokens.typography)) {
    if (!type.fontFamily) continue
    assert.ok(css.includes(`--mb-${kind}-weight: ${type.fontWeight};`))
    assert.ok(css.includes(`--mb-${kind}-leading: ${type.lineHeight};`))
  }
  for (const [role, value] of Object.entries(tokens.spacing.scale)) assert.ok(css.includes(`--mb-space-${role}: ${value};`))
  for (const [role, value] of Object.entries(tokens.radii)) assert.ok(css.includes(`--mb-${role}-radius: ${value};`))
  for (const [role, value] of Object.entries(tokens.motion.duration)) assert.ok(css.includes(`--mb-${role}-time: ${value};`))
  for (const [role, value] of Object.entries(tokens.motion.easing)) assert.ok(css.includes(`--mb-ease-${role}: cubic-bezier(${value.join(', ')});`))
  assert.ok(css.includes(`--mb-tap: ${tokens.spacing.tap};`))
  assert.ok(css.includes(`--mb-stroke: ${tokens.spacing.hairline};`))
  assert.ok(css.includes('--mb-hairline: var(--mb-stroke) solid var(--mb-line);'))
})

const hashes = Object.fromEntries(read('test/source-sha256.txt').trim().split('\n').map(line => line.split(/\s+/).reverse()))
const digest = file => createHash('sha256').update(readFileSync(join(root, 'src', file))).digest('hex')

test('seven font faces and both SIL OFL files are byte-identical to source', () => {
  const fonts = Object.keys(hashes).filter(file => file.startsWith('fonts/')).sort()
  assert.equal(fonts.filter(file => file.endsWith('.woff2')).length, 7)
  const licenses = ['fonts/OFL-IBMPlex.txt', 'fonts/OFL-InstrumentSerif.txt']
  assert.deepEqual(fonts.filter(file => file.endsWith('.txt')), licenses)
  assert.deepEqual(readdirSync(join(root, 'src/fonts')).map(name => 'fonts/' + name).sort(), fonts)
  const references = [...css.matchAll(/src: url\('\.(\/fonts\/[^']+\.woff2)'\) format\('woff2'\);/g)].map(([, file]) => file.slice(1)).sort()
  assert.deepEqual(references, fonts.filter(file => file.endsWith('.woff2')))
  assert.equal([...css.matchAll(/@font-face\s*\{/g)].length, 7)
  for (const font of fonts) assert.equal(digest(font), hashes[font], font)
  for (const license of licenses) assert.match(read('src/' + license), /SIL OPEN FONT LICENSE Version 1\.1/)
})

test('the canonical M2 · C1 mark retains exact bytes, viewBox and slash geometry', () => {
  assert.equal(hashes['mark.svg'], 'f27f294cb387b23a93b1cfbb74a3ce98825a39c415c2dd64276ba5887f4663a1')
  for (const file of ['mark.svg', 'mark-dark.svg']) {
    assert.equal(digest(file), hashes[file], file)
    const mark = read('src/' + file)
    assert.match(mark, /viewBox="0 0 32 32"/)
    assert.deepEqual([...mark.matchAll(/<polygon points="([^"]+)"/g)].map(([, pts]) => pts), [
      '3.5,26 9.5,6 14.3,6 8.3,26',
      '11.3,26 17.3,6 22.1,6 16.1,26',
      '19.1,26 25.1,6 29.5,6 23.5,26',
    ])
  }
})

function* walk(dir) {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const file = join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(file)
    else yield file
  }
}
function checkLocal(file, value) {
  if (value.startsWith('#')) return
  value = value.split(/[?#]/)[0]
  const path = value.startsWith('/') && !value.startsWith('//') ? join(root, 'dist', value) : resolve(root, file, '..', value)
  assert.doesNotMatch(value, /^(?:[a-z][a-z\d+.-]*:|\/\/)/i, `${file}: ${value}`)
  assert.doesNotMatch(relative(root, path), /^\.\./, `${file}: ${value}`)
  assert.ok(statSync(path, { throwIfNoEntry: false }), `${file}: missing ${value}`)
}

test('all browser assets are self-contained and use no inline JS, style, handlers or markup injection', () => {
  // dist/ is the published site: kit at the root, the package under /src/.
  for (const file of walk('dist')) {
    const ext = extname(file)
    if (!['.html', '.svg', '.css', '.js', '.mjs'].includes(ext)) continue
    const code = read(file)
    const withoutXmlNamespace = code.replaceAll('xmlns="http://www.w3.org/2000/svg"', '')
    assert.doesNotMatch(withoutXmlNamespace, /(?:\bhttps?:\/\/|(?:href|src)\s*=\s*["']\/\/)/i, file)
    assert.doesNotMatch(code, /\b(?:innerHTML|outerHTML|insertAdjacentHTML|setAttributeNS)\b|\beval\s*\(|new\s+Function\b/, file)
    assert.doesNotMatch(code, /\.style\b|\bsetAttribute\s*\(\s*['"](?:style|on\w+)['"]/i, file)
    if (ext === '.html' || ext === '.svg') {
      assert.doesNotMatch(code, /<style\b|\s(?:style|on[a-z]+|srcdoc)\s*=/i, file)
      assert.doesNotMatch(code, /\bjavascript\s*:/i, file)
      for (const [, attrs, inline] of code.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
        assert.match(attrs, /\bsrc\s*=/i, file)
        assert.equal(inline.trim(), '', file)
      }
      for (const [, value] of withoutXmlNamespace.matchAll(/\b(?:href|src)\s*=\s*["']([^"']+)["']/gi)) checkLocal(file, value)
    }
    if (ext === '.css') {
      assert.doesNotMatch(code, /@import\b/i, file)
      for (const [, value] of code.matchAll(/\burl\(\s*["']?([^"'\s)]+)["']?\s*\)/gi)) checkLocal(file, value)
    }
    if (ext === '.mjs') {
      for (const [, value] of code.matchAll(/\bfrom\s+["']([^"']+)["']/g)) checkLocal(file, value)
      assert.doesNotMatch(code, /\bfetch\s*\(|XMLHttpRequest|WebSocket|sendBeacon/, file)
    }
  }
})

test('the external theme bootstrap blocks the parser before all stylesheets', () => {
  for (const [file, tag] of [['kit/index.html', '<script src="src/theme-init.js"></script>'], ['kit/404.html', '<script src="/src/theme-init.js"></script>']]) {
    const html = read(file)
    assert.ok(html.indexOf(tag) > html.indexOf('<head>'), file)
    assert.ok(html.indexOf(tag) < html.indexOf('rel="stylesheet"'), file)
    assert.ok(html.indexOf(tag) < html.indexOf('</head>'), file)
  }
})

test('keyboard focus uses the real segment labels and their contrasting selected colors', () => {
  const primitives = read('src/primitives.css').replace(/\/\*[\s\S]*?\*\//g, '')
  const selected = ".mb .mb-segment > button[aria-selected='true']"
  const keyboard = ':has(> button:focus-visible)'
  const spring = `.mb .mb-segment:has(> .mb-segment-ink):not(${keyboard}) > button[aria-selected='true']`
  const rules = Object.fromEntries([...primitives.matchAll(/([^{}]+)\{([^{}]+)\}/g)]
    .map(([, selector, declarations]) => [selector.trim(), declarations.trim()]))
  assert.match(rules[selected], /background: var\(--mb-cta-bg\);/)
  assert.match(rules[selected], /color: var\(--mb-cta-fg\);/)
  assert.match(rules[spring], /background: transparent;/)
  assert.match(rules[`.mb-segment${keyboard} > .mb-segment-ink`], /visibility: hidden;/)
  assert.match(rules['.mb .mb-segment > button:focus-visible'], /outline-offset: -2px;/)
})

test('the playground preloads both marks and its first faces', () => {
  const html = read('kit/index.html')
  const documentHead = html.slice(0, html.indexOf('</head>'))
  for (const asset of ['mark.svg', 'mark-dark.svg']) {
    assert.ok(documentHead.includes(`<link rel="preload" href="src/${asset}" as="image" type="image/svg+xml">`))
  }
  assert.ok(documentHead.includes('<link rel="preload" href="src/fonts/ibm-plex-sans-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>'))
})

test('package exports resolve without installs, build steps or dependencies', () => {
  const pkg = JSON.parse(read('package.json'))
  for (const key of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) {
    assert.deepEqual(pkg[key] ?? {}, {}, key)
  }
  for (const [key, file] of Object.entries(pkg.exports)) {
    assert.ok(file.startsWith('./src/'), key)
    assert.ok(statSync(join(root, file.replace(/\*$/, '')), { throwIfNoEntry: false }), key)
  }
  assert.equal(pkg.name, '@misty-step/manaburn')
  assert.deepEqual(pkg.files, ['src', 'DESIGN.md'], 'the kit stays out of the consumer package')
  for (const entry of ['theme.mjs', 'springs.mjs', 'field.mjs', 'manaburn.css', 'primitives.css', 'tokens.json', 'mark.svg', 'theme-init.js']) {
    assert.equal(pkg.exports['./' + entry], './src/' + entry)
  }
})
