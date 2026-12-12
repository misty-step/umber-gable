---
version: "2.2"
arms: 1
name: "Manaburn"
description: "Warm archival paper and deep slate planes, editorial Instrument Serif + IBM Plex typography, vermilion editorial accent, ink-pill actions, and tactile interactive halftone field — with full System/Light/Dark theme support everywhere."
colors:
  light:
    canvas: "#ECE7DB"
    surface: "#F3EFE5"
    ink: "#1B1A16"
    muted: "#5E5A4F"
    line: "#1B1A1626"
    accent: "#D23F1E"
    accent-text: "#BB381B"
    cta-bg: "#1B1A16"
    cta-fg: "#F3EFE5"
  dark:
    canvas: "#0E1115"
    surface: "#13171C"
    ink: "#ECE8DE"
    muted: "#9AA2AB"
    line: "#ECE8DE1F"
    accent: "#E85B3A"
    accent-text: "#E85B3A"
    accent-secondary: "#7EA2FF"
    cta-bg: "#ECE8DE"
    cta-fg: "#0E1115"
typography:
  display:
    fontFamily: "Instrument Serif"
    fontWeight: 400
    lineHeight: 0.96
    letterSpacing: "-0.015em"
  body:
    fontFamily: "IBM Plex Sans"
    fontWeight: 400
    lineHeight: 1.55
  mono:
    fontFamily: "IBM Plex Mono"
    fontWeight: 400
    lineHeight: 1.45
    fontVariantNumeric: "tabular-nums"
theme:
  default: "system"
  supports: ["system", "light", "dark"]
  liveSystemUpdates: true
  fouc: false
---

# Manaburn

Derived directly from the live `mistystep.io` implementation (`app/umber-gable.css`), locked as the family aesthetic for `mistystep.io`, `overmind`, and `scry` (with room for tasteful product variation).

## Core Principles

1. **System-first Light & Dark everywhere:** Default to OS `prefers-color-scheme`, react live when the OS setting changes (unless the visitor explicitly toggled a theme), and provide a clean Light/Dark toggle on every route with zero flash of wrong theme.
2. **Material warmth & ink contrast:** Light mode lives on warm archival paper (`#ECE7DB` canvas, `#F3EFE5` surface) with deep charcoal ink (`#1B1A16`) and vermilion-terracotta (`#D23F1E`) editorial emphasis. Dark mode lives on deep slate (`#0E1115` canvas, `#13171C` surface) with warm off-white ink (`#ECE8DE`) and glowing warm vermilion (`#E85B3A`) / slate-blue (`#7EA2FF`) accents.
3. **Editorial typography:** Self-hosted `Instrument Serif` for display and titles (at most one italic vermilion accent phrase per display headline), `IBM Plex Sans` for prose and UI controls, `IBM Plex Mono` for dates, versions, prices, hosts, and tabular figures. Zero cross-origin font requests.
4. **Tactile craft & ergonomics:** High-contrast ink-pill primary CTAs (`#1B1A16` / `#F3EFE5` light; `#ECE8DE` / `#0E1115` dark), softly rounded surfaces (`12px–16px` cards, `9999px` pills), `1px` hairline dividers, `>= 44px` tap targets on mobile, `0px` horizontal overflow at `390px`, and `prefers-reduced-motion` honored cleanly on the interactive halftone dot field.

## Playground

Studio at https://mistystep.io/ is the visual reference and opening composition. Match its floating mark, segmented navigation and primary action, the scale and line breaks of “Tools and games we run *every day.*”, the field fading around the type, and the asymmetry of the four-product index alongside the Advisory invitation. Preserve the real content, movement, whitespace and responsive reflow. The headline sits directly on the canvas. Compare at equal viewport sizes with the tuning controls hidden.

Studio's native pairing is warm paper with drifting ink and vermilion halftones. Advisory at https://mistystep.io/advisory pairs slate with contours and circuitry around the engagement ladder. Make both complete looks easy to recall. A dark Studio keeps the organic forms. A light Advisory keeps the contours. System remains the default. Changing the app or page must never silently discard a design experiment.

The page being tuned gets the space. Keep controls quiet, organized by what changes, and independent of the specimen's styling. Let me focus on just the page and bring the controls back without losing my place. On phones keep the effect visible while tuning. Prefer direct manipulation, meaningful units, a way back to individual defaults and a short path to the controls for the element I am looking at. Use plain actions, inline feedback, a single drawn theme control and no modal inspectors.

Spellbook reads like a well-set field guide. Overmind uses compact rows and aligned figures. Carry the same material, typography and tactile feedback into actual components and their states. Avoid wrapping every view in the same card.

## Shipped playground

- **Frame.** The page being tuned fills the viewport behind a fixed 360 px controls panel on the surface plane (right, hairline). Below 760 px the panel is a bottom sheet at `min(48svh, 440px)` with an 18 px top radius, so the page stays visible above the thumb. `Hide controls` slides the panel away (240 ms drawer ease) without losing its tab or scroll; the dock (theme icon and `Show controls`) then floats mid-right on desktop and anchors in a 52 px surface strip below the stage on phones so it never covers page targets. The panel keeps the package defaults: tuning never restyles it.
- **Studio and Advisory.** Recreated at the live proportions with tuning hidden: 64 px header (60 px under 640 px) with the mark pill, the Studio/Advisory segment (80/98 px buttons on the tuned spring) and `Scope a build`; the headline at `clamp(48px, 6.7cqi, 100px)`, leading .93, tracking −.018em, max 16ch, directly on the canvas; the four-product index (1.45fr) beside the always-slate Advisory door (1fr), 12 px apart, max 1000 px; the mono footer. Advisory shows the three-rung ladder (middle rung tinted) and `Request a …`, whose label follows the chosen rung. Header controls are 40 px on desktop as on the live site and 44 px on phones. Outbound links show a short toast instead of leaving.
- **Views.** Studio, Advisory, Spellbook search (results expand to skill detail), Spellbook field guide (a long read at the reading width), Overmind inbox (row titles open the run), run detail with facts and evidence, ledger (sortable, filterable table with totals), settings (validated form with busy and saved states) and Components (every shared component in its states). App views use their product's top bar and never wrap the page in one card. The field's quiet area covers the hero on Studio and Advisory and the whole page column elsewhere.
- **Panel.** `Tune`, `Compare` (disabled until there is something to compare; `Show edits` while pressed), then seven tabs in a 4 × 2 track: Page, Color, Type, Space, Buttons, Field, Share. A dot marks tabs with changes. One mono status line carries feedback and `Undo` after a bulk reset or an original look. Every control has a mono uppercase label, its value in meaningful units, and a reset glyph (44 px hit area) once it differs from the default. Unavailable options are disabled with a one-line reason (background off, halftone-only, reduced motion, weights a face does not ship, comparing).
- **Page tab.** The views grouped by product, `Studio original` (Studio in Light) and `Advisory original` (Advisory in Dark), which restore every default with Undo, and `Find controls for an element`: the next click on the page opens and focuses that element's controls. Hovering or focusing any control traces the elements it changes with a dashed accent outline.
- **Settings.** Color: five accent presets, then canvas, surface, text, accent and divider (with strength) for the theme showing, each with contrast feedback; small accent text is derived to keep 4.5:1. Type: face, size, weight, leading and tracking for display, body and metadata. Space: reading width, margins, gaps, padding, row height, corner radius, stroke, elevation. Buttons and motion: shape (0–24 px or pill), size (44–60 px), press depth, transition timing, spring stiffness and damping. Field: Halftone, Dots, Hatch, Still or Off; forms (Page, Organic, Contours); dot spacing and size; moving forms; speed; ink and accent balance; intensity; quiet area; lens and ripple strength and reach.
- **Share tab.** The link (view plus changed settings, no form input) with `Copy link`; the exported CSS (only the changed custom properties) with `Copy CSS` and `Copy JSON`; `Reset everything`.
- **Comparing** shows the starting point (defaults, or the design a link opened) on the page and field with every control disabled; edits, the page and its task state return unchanged.
- **Theme.** One 44 px icon button cycles System (half disc), Light (sun), Dark (moon); its label names the current state and the next. Palette and field form are independent: a dark Studio keeps the organic forms, a light Advisory keeps the contours.
- **404.** `This page burned off.` in the display face with the mark and an `Open the kit` pill.

## Original extraction reference

These notes describe the Umber Gable source, including historical names and interactions. The Manaburn playground replaced the specimen UI and its inspector drawer; its Studio and Advisory views recreate the live doors.

Source: `misty-step/misty-step` master at `33441f854a337cd1cee92a46fd64c1cc7798a1f9`. The source design contract above is preserved. The standalone package exposes its roles in `src/tokens.json` and `src/manaburn.css` (`--mb-*`).

- **Theme and doors are independent.** The source implementation ties Studio to paper and Advisory to slate (using slate-blue accents). The package lets either door use either palette: vermilion remains the editorial accent in both themes; slate-blue remains available as dark's secondary accent and colors the original contour/circuit field. The independent System/Light/Dark controller and appearance picker implement the contract in this document; they were not present in the source Umber Gable chrome.
- **Chrome and surfaces.** The source mark/door/CTA layout, display proportions, editorial index, three-card Advisory grid, mono footer and right/bottom sheet translate into scoped CSS primitives. A 16 px card, 20 px sheet, 1 px rules and 44 px controls resolve the source's varying sizes against the package intent. No inquiry form, backend, links or analytics from the site are copied.
- **Type and mark provenance.** All seven WOFF2s and both OFL notices come directly from `app/fonts/`, and the CSS faces come from `app/globals.css`. The playground preloads both mark variants and loads all seven local faces through `@font-face` and `document.fonts.load`, then remeasures the field's calm region once the faces settle rather than hiding the entire page behind the source React font gate. There is no standalone SVG in the source tree: `src/mark.svg` is the exact SVG string fixture in `lib/design-tokens.test.ts`; the dark variant is the unmodified output of the same upstream `lib/mark.ts` serializer with its dark fills. Both omit the separate favicon serializer's embedded stylesheet. Geometry, fills and bytes are not redrawn or normalized.
- **Motion and CSP.** The original Bayer shader, pointer lens, ripples and 240 Hz spring integrator are vanilla ESM. Canvas dimensions are set via canvas properties and its external stylesheet; segment motion uses the Web Animations API instead of inline styles. UI transitions use 120–280 ms; the field retains the source's longer optional seam. Reduced motion snaps controls and renders one static halftone frame per state or size change.
