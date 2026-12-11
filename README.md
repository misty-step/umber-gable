# Umber Gable

Misty Step’s living design system: archival paper, editorial slate, self-hosted type, and an interactive halftone field. No framework, runtime dependencies, bundling step, or external requests.

## Use it

Install with `npm install github:misty-step/umber-gable` (with access to the repository), or vendor `src/` intact. The CSS resolves its font files relative to itself.

Serve the package assets under your own origin. To prevent a flash of the wrong theme, load the classic bootstrap **before** the stylesheets, without `async`, `defer`, or `type="module"`. Apply `.ug` to the root or to a wrapper for the primitive surface and typography:

```html
<html lang="en" class="ug">
<head>
  <meta charset="utf-8">
  <meta name="color-scheme" content="light dark">
  <script src="/assets/umber-gable/theme-init.js"></script>
  <link rel="stylesheet" href="/assets/umber-gable/umber-gable.css">
  <link rel="stylesheet" href="/assets/umber-gable/primitives.css">
</head>
```

CSS alone follows the OS. In your external module, use `createTheme()` from `@misty-step/umber-gable/theme.mjs` to wire appearance controls to `theme.set('system' | 'light' | 'dark')`. Read `theme.preference` (the choice) or `theme.resolved` (the actual palette); `theme.subscribe(({ preference, resolved }) => …)` returns an unsubscribe function. Use one controller per document and call `destroy()` on teardown. The explicit choice is stored per origin; System removes it.

- **Tokens:** `@misty-step/umber-gable/tokens.json` and the corresponding `--ug-*` CSS properties. The palettes use standard CSS `color-scheme` and `light-dark()`.
- **Primitives:** `ug-chrome`, `ug-segment`, `ug-card`, `ug-card-divide`, `ug-pill`, `ug-pill-secondary`, `ug-icon`, `ug-meta`, `ug-popover` and native `dialog.ug-dialog`. See [the specimen markup](showcase/index.html) for accessible composition. Wire the dialog with `showModal()` / `close()`.
- **Field:** `mountField(box, canvas, theme.resolved, () => hero)` from `field.mjs`. Give the decorative canvas a fixed, viewport-sized `.ug-field` wrapper marked `aria-hidden="true"`. Wire viewport coordinates to `pointer` and `poke`, call `leave` on pointer exit, and `measureCalm()` after the hero moves or its fonts load. Call `setTheme(resolved)` to change immediately or `setTheme(resolved, [x, y])` for the dithered seam. The renderer follows reduced motion itself, pauses when hidden, and has a static CSS fallback without WebGL2. Call `destroy()` when removing it.
- **Springs:** `spring(k, c, initial)` returns a state with position `x`, velocity `v` and target `t`. Change `t` and use `runSprings(dt => stepSpring(state, dt))` on the shared frame loop. `stepSpring` returns true at rest, and `snapSpring(state, target)` sets the target without animation.
- **Mark:** use `mark.svg` and `mark-dark.svg` as supplied. The source geometry and fills are preserved; the specimen selects the matching variant.

## See and verify

- `npm run preview` serves the specimen at `/showcase/` on port 4173 with a strict CSP. The same assets work on any static host that serves `.mjs` as JavaScript.
- `npm test` runs the dependency-free Node test suite.
- [DESIGN.md](DESIGN.md) records the source revision, design rules, and extraction boundaries. [The checksum manifest](test/source-sha256.txt) pins the original mark and font bytes. Font license notices ship under `src/fonts/`.
