# Manaburn

Misty Step’s design system: archival paper, editorial slate, self-hosted type, tactile springs and an interactive halftone field. Manaburn succeeds Umber Gable. No framework, runtime dependencies, bundling step or external requests.

## Use it

Install with `npm install github:misty-step/manaburn` (with access to the repository), or vendor `src/` intact. The CSS resolves its font files relative to itself. The package ships `src/` only; the playground stays out of your runtime.

Serve the package assets under your own origin. To prevent a flash of the wrong theme, load the classic bootstrap **before** the stylesheets, without `async`, `defer` or `type="module"`. Apply `.mb` to the root or to a wrapper for the primitive surface and typography:

```html
<html lang="en" class="mb">
<head>
  <meta charset="utf-8">
  <meta name="color-scheme" content="light dark">
  <script src="/assets/manaburn/theme-init.js"></script>
  <link rel="stylesheet" href="/assets/manaburn/manaburn.css">
  <link rel="stylesheet" href="/assets/manaburn/primitives.css">
</head>
```

CSS alone follows the OS. In your external module, use `createTheme()` from `@misty-step/manaburn/theme.mjs` to wire one appearance control to `theme.set('system' | 'light' | 'dark')`. Read `theme.preference` (the choice) or `theme.resolved` (the actual palette); `theme.subscribe(({ preference, resolved }) => …)` returns an unsubscribe function. Use one controller per document and call `destroy()` on teardown. The explicit choice is stored per origin under `manaburn.theme`; System removes it.

- **Tokens:** `@misty-step/manaburn/tokens.json` and the matching `--mb-*` CSS properties, including per-role size and tracking (`--mb-display-scale`, `--mb-body-scale`, `--mb-meta-scale`, `--mb-body-tracking`, `--mb-meta-tracking`), `--mb-measure`, `--mb-pad`, `--mb-row`, `--mb-stroke` (which `--mb-hairline` uses) and `--mb-shadow`. The palettes use standard CSS `color-scheme` and `light-dark()`. Use `--mb-accent` for marks, rules, focus and display type, and `--mb-accent-text` for small accent text (4.5:1).
- **Vary your product’s look without forking:** override roles after `manaburn.css`, for the whole document or a wrapper. The [playground](#see-and-verify) exports exactly this block:

  ```css
  :root {
    --mb-accent: light-dark(#4A6A26, #9CBF6A);
    --mb-accent-secondary: light-dark(#4A6A26, #9CBF6A);
    --mb-accent-text: light-dark(#4A6A26, #9CBF6A);
    --mb-display: 'IBM Plex Sans', sans-serif;
    --mb-display-scale: 1.2;
    --mb-measure: 60ch;
    --mb-card-radius: 6px;
    --mb-pill-radius: 4px;
    --mb-press-scale: 0.93;
  }
  ```

- **Primitives:** `mb-chrome`, `mb-segment`, `mb-card`, `mb-card-divide`, `mb-lift`, `mb-pill`, `mb-pill-secondary`, `mb-icon`, `mb-meta`, `mb-display`, `mb-title`, `mb-popover`, `mb-options` and native `dialog.mb-dialog` (wire it with `showModal()` / `close()`). Pills press with a scale and a tint, so they still answer with reduced motion; `:disabled` pills read as disabled. See [the playground markup](kit/index.html) for accessible composition.
- **Field:** `mountField(box, canvas, theme.resolved, () => calmElement)` from `field.mjs`. Give the decorative canvas a fixed, viewport-sized `.mb-field` wrapper marked `aria-hidden="true"`. Wire viewport coordinates to `pointer` and `poke`, call `leave` on pointer exit, and `measureCalm()` after the calm element moves or its fonts load. Palette and form are separate: `setTheme(resolved, [x, y]?)` changes paper or slate, and `setForm('organic' | 'contours', [x, y]?)` changes the drifting forms or the contour map, each with an optional dithered seam from a point. Until `setForm` is called the form follows the theme, as in the source. `setColors({ canvas, ink, accent })` takes `[paper, slate]` hex pairs (omitted roles keep the source colors; `setAccent(light, dark)` remains), and `tune({ cell, dot, count, speed, balance, calm, lens, lensReach, ripple, rippleReach })` adjusts the field from `FIELD_DEFAULTS`, which reproduce the source. `pause(true)` stops drawing. Set `data-mb-texture` on the wrapper to `halftone` (default), `still`, `dots`, `hatch` or `off`; `--mb-field-intensity`, `--mb-field-cell` and `--mb-field-dot` shape the CSS textures. The renderer follows reduced motion itself, pauses when hidden, and falls back to a static halftone without WebGL2. Call `destroy()` when removing it.
- **Springs:** `spring(k, c, initial)` returns a state with position `x`, velocity `v` and target `t`. Change `t` and use `runSprings(dt => stepSpring(state, dt))` on the shared frame loop. `stepSpring` returns true at rest, and `snapSpring(state, target)` sets the target without animation.
- **Mark:** use `mark.svg` and `mark-dark.svg` as supplied. The source geometry and fills are preserved.

## See and verify

- `npm run preview` builds `dist/` and serves it on port 4173 with the strict CSP from `dist/_headers`. The site root is the playground at `/#kit`. It opens on Misty Step Studio at the live proportions. Tune one design and carry it through Advisory, Spellbook search and its field guide, the Overmind inbox, a run with evidence, the ledger, settings and every component. Compare with the starting point, reset a setting, a group or everything, copy a link that reopens the view and design (first-preview links still open), and export CSS or JSON.
- `npm run build` regenerates `dist/`, the deployable static site (kit at the root, the package under `/src/`, `_headers` with the CSP and JavaScript type for `.mjs`). `npx wrangler deploy` from the repository root serves it through Workers static assets with the bespoke 404 (`wrangler.jsonc`). A test fails if `dist/` is stale.
- `npm test` runs the dependency-free Node test suite.
- `npm run check:browser [-- <url>]` drives Chrome (`HEADED=1` for a visible window) against the preview or a deployed URL. It checks that every setting changes the rendered page, springs and lens follow the tuning, compare and reload keep state, links reopen in a fresh profile (v2 and first-preview), 1280 and 390 px have no overflow and keep 44 px targets in Light and Dark, text contrast holds at every accent preset, and there are no console or CSP errors.
- [DESIGN.md](DESIGN.md) records the approved look, the source revision and extraction boundaries. [The checksum manifest](test/source-sha256.txt) pins the original mark and font bytes. Font license notices ship under `src/fonts/`.
