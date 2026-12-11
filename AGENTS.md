# Umber Gable

Read `intent/*.md` for what this living aesthetic package must deliver.

- **Zero dependencies, framework-agnostic:** Plain CSS custom properties, vanilla ESM modules, self-hosted WOFF2 fonts (with OFL notices), and canonical SVG mark bytes — importable directly by Next.js (`misty-step`), Cloudflare Workers vanilla DOM (`overmind`), Go HTML templates (`scry`), or any future web app.
- **Strict CSP safe:** No `innerHTML`, no inline scripts/styles/handlers, zero third-party font or CDN requests.
- **Universal theme invariant:** Defaults to OS `prefers-color-scheme`, reacts live to OS changes until overridden, supports full crafted Light and Dark themes with zero flash on load (FOUC = 0), and honors `prefers-reduced-motion`.
- **Canonical source:** Extract faithfully from live `misty-step/misty-step` (`DESIGN.md`, `app/umber-gable.css`, `components/umber-gable/{field,springs,chrome}.*`, `app/fonts/`, canonical `M2 · C1` mark bytes). Never invent lookalike marks or substitute system fonts.
- **Direct merge authorized:** Foreman runs that pass `npm test` and cross-family blind verification in a real browser (1440px + 390px, Light + Dark, 0px overflow) are authorized to merge directly to `main`.
