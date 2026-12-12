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

- **Layout.** A 64 px surface bar (mark pill left, theme icon right) over two panes: the example stage (scrolls on its own, field visible around the card) and a 368 px controls rail on the surface plane with a hairline. Below 760 px the rail docks under the stage at `min(46svh, 430px)`, so the example and the controls under the thumb stay in view together.
- **Rail.** A sticky row of three equal actions — `Compare` (secondary; `Show edits` and ink-filled while pressed), `Copy link` (ink pill), `Reset` (secondary) — then one mono status line, then the controls: Color (five 44 px swatches: Vermilion, Ultramarine, Moss, Ochre, Plum, each at least 3:1 on paper and slate for marks, rules, focus and display type, with a text role at least 4.5:1 for small text), Type scale (85–130 %), Density (Compact, Regular, Airy), Button shape (Pill, Soft, Square), Press (Soft, Firm, Deep), Spring (Calm: slow, critically damped; Lively: the source segment spring; Bouncy: a visible overshoot — driving the example switcher and the lens), Background (Halftone, Dots, Hatch, Off), Pointer (Still, Lens, Ripple), Intensity (0–100 %), and a collapsed `Export values` with the CSS block plus `Copy CSS` / `Copy JSON`. Legends are uppercase mono 12 px muted. Choices are native radios drawn as a segmented track whose checked option takes the ink fill. The rail is never scaled by the design it tunes.
- **Comparing** shows the starting point (the defaults, or the design a shared link opened) on the stage and field, with an ink `Starting point` tag beside the example switcher and every control disabled; edits return unchanged.
- **Accent text.** Small text in the accent (status labels, the empty-state quote) uses `--mb-accent-text` (`#BB381B` on paper; the dark accent on slate), which keeps 4.5:1 at every type scale. `--mb-accent` stays the approved vermilion for marks, rules, focus rings and display type.
- **Field accent.** Vermilion keeps the source field colors (vermilion dots on paper, slate-blue on the contour field); another accent recolors the field's dots in both themes.
- **Spellbook card.** The page `h1` is the label `What do you need to do?`, set as the display line (italic accent on “to do?”), then a pill search field with a drawn search icon and an ink `Search` pill, then `Try` chips. The card opens on the question alone; a search (an empty one browses all fourteen skills) brings a hairline list on one subgrid: mono skill name, muted summary, right-aligned mono shelf, chevron; a row expands to its detail and a `Copy /name` pill. Matches are underlined in the accent. The empty state is a display-face sentence quoting the query with `Clear search`.
- **Overmind card.** `Inbox` title and a `Needs me` / `All` segmented filter with mono counts, then dense hairline rows: mono time, drawn status icon and label (accent for Needs review and Failed), title over mono repository, and one action pill (`Approve`, `Retry`, `Archive`; disabled while Running). Clearing the filter leaves `Nothing needs you.` with `Show all runs`.
- **Theme.** One 44 px icon button cycles System (half disc), Light (sun), Dark (moon); its label names the current state and the next.
- **404.** `This page burned off.` in the display face with the mark and an `Open the kit` pill.

## Original extraction reference

These notes describe the Umber Gable source, including historical names and interactions. The Manaburn playground replaced the specimen UI, its doors, index cards and inspector drawer.

Source: `misty-step/misty-step` master at `33441f854a337cd1cee92a46fd64c1cc7798a1f9`. The source design contract above is preserved. The standalone package exposes its roles in `src/tokens.json` and `src/manaburn.css` (`--mb-*`).

- **Theme and doors are independent.** The source implementation ties Studio to paper and Advisory to slate (using slate-blue accents). The package lets either door use either palette: vermilion remains the editorial accent in both themes; slate-blue remains available as dark's secondary accent and colors the original contour/circuit field. The independent System/Light/Dark controller and appearance picker implement the contract in this document; they were not present in the source Umber Gable chrome.
- **Chrome and surfaces.** The source mark/door/CTA layout, display proportions, editorial index, three-card Advisory grid, mono footer and right/bottom sheet translate into scoped CSS primitives. A 16 px card, 20 px sheet, 1 px rules and 44 px controls resolve the source's varying sizes against the package intent. No inquiry form, backend, links or analytics from the site are copied.
- **Type and mark provenance.** All seven WOFF2s and both OFL notices come directly from `app/fonts/`, and the CSS faces come from `app/globals.css`. The playground preloads both mark variants, the display faces and IBM Plex Sans 500, then remeasures the field's calm region once the faces settle rather than hiding the entire page behind the source React font gate. There is no standalone SVG in the source tree: `src/mark.svg` is the exact SVG string fixture in `lib/design-tokens.test.ts`; the dark variant is the unmodified output of the same upstream `lib/mark.ts` serializer with its dark fills. Both omit the separate favicon serializer's embedded stylesheet. Geometry, fills and bytes are not redrawn or normalized.
- **Motion and CSP.** The original Bayer shader, pointer lens, ripples and 240 Hz spring integrator are vanilla ESM. Canvas dimensions are set via canvas properties and its external stylesheet; segment motion uses the Web Animations API instead of inline styles. UI transitions use 120–280 ms; the field retains the source's longer optional seam. Reduced motion snaps controls and renders one static halftone frame per state or size change.
