---
version: "2.1"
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
    cta-bg: "#1B1A16"
    cta-fg: "#F3EFE5"
  dark:
    canvas: "#0E1115"
    surface: "#13171C"
    ink: "#ECE8DE"
    muted: "#9AA2AB"
    line: "#ECE8DE1F"
    accent: "#E85B3A"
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

The live example is the focus. Put the current controls next to the result, with a clear way to compare, share and reset. On small screens keep the change visible under the user's fingers. Show the design at working size. Use plain action labels, inline feedback and a single drawn theme control. Skip the introduction, ornamental arrows and modal inspectors.

Give Spellbook the rhythm of a well-set field guide. Let the search itself carry the composition, with generous space for the question and tighter type for matched skills. Overmind reads like an operator's inbox, with aligned times and crisp rows. Type, ink, paper and touch tie the two together. The field can be playful around the edges while preserving a quiet reading area. A button should feel good to press even with motion off.

## Original extraction reference

These notes describe the Umber Gable source, including historical names and interactions. The Manaburn playground supersedes the specimen UI.

Source: `misty-step/misty-step` master at `33441f854a337cd1cee92a46fd64c1cc7798a1f9`. The source design contract above is preserved. The standalone package exposes its roles in `src/tokens.json` and `src/umber-gable.css`.

- **Theme and doors are independent.** The source implementation ties Studio to paper and Advisory to slate (using slate-blue accents). The package lets either door use either palette: vermilion remains the editorial accent in both themes; slate-blue remains available as dark's secondary accent and colors the original contour/circuit field. The independent System/Light/Dark controller and appearance picker implement the contract in this document; they were not present in the source Umber Gable chrome.
- **Chrome and surfaces.** The source mark/door/CTA layout, display proportions, editorial index, three-card Advisory grid, mono footer and right/bottom sheet translate into scoped CSS primitives. A 16 px card, 20 px sheet, 1 px rules and 44 px controls resolve the source's varying sizes against the package intent. The specimen drawer is local UI only; it does not copy the site's inquiry form, backend, links or analytics.
- **Type and mark provenance.** All seven WOFF2s and both OFL notices come directly from `app/fonts/`, and the CSS faces come from `app/globals.css`. The specimen preloads both mark variants, the display faces and IBM Plex Sans 500, then remeasures the field's calm region once the faces settle rather than hiding the entire page behind the source React font gate. There is no standalone SVG in the source tree: `src/mark.svg` is the exact SVG string fixture in `lib/design-tokens.test.ts`; the dark variant is the unmodified output of the same upstream `lib/mark.ts` serializer with its dark fills. Both omit the separate favicon serializer's embedded stylesheet. Geometry, fills and bytes are not redrawn or normalized.
- **Motion and CSP.** The original Bayer shader, pointer lens, ripples and 240 Hz spring integrator are vanilla ESM. Canvas dimensions are set via canvas properties and its external stylesheet; segment motion uses the Web Animations API instead of inline styles. UI transitions use 120–280 ms; the field retains the source's longer optional seam. Reduced motion snaps controls and renders one static halftone frame per state or size change.
