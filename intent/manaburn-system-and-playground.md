# Tune Manaburn across real pages and components

Open `/#kit` on Misty Step Studio, tune a design and use it across the whole kit before deciding what to keep.

## What I can try

- Recreate the live Studio and Advisory pages at their actual proportions. Both have a reference setting for the original look. Page, background style and System/Light/Dark are independent. I can use Studio’s moving halftone in Dark, apply it to an inbox, or put Advisory’s contour field behind Studio without changing the layout. Follow DESIGN.md.
- Carry the same edits through Studio, Advisory, Spellbook search, its results and skill detail, Overmind inbox, a run detail with evidence, a long reading page, a settings form and a dense data table. Use realistic local content and working interactions, including search, empty and recovery, filtering, sorting and validation. Examples never change real products.
- Try the shared components on their own and on pages. Include navigation and tabs, buttons and icon actions, links, text inputs, selects, sliders, checkboxes, radios, switches, lists, cards, tables, badges and feedback. Exercise long content, keyboard focus, pressed, selected, disabled, busy, success and error states where meaningful. Make it easy to find where a change has an effect.
- Explore beyond presets. Tune canvas, surface, text, accent and divider colors independently with contrast feedback. Vary display, body and metadata typography separately, including face, size, available weights, leading and tracking. Explore reading width, margins, gaps, padding, row height, corner radius, stroke and elevation. Change button shape, size, press depth, transition timing and spring stiffness and damping.
- Shape the field itself. Adjust the scale and spacing of the dots, distribution and speed of the moving forms, ink and accent balance, intensity and the quiet area around text. Vary lens and ripple strength and reach. Keep the simpler dots, hatch, still and off options. Each adjustment changes the rendered result. Hidden or unavailable options have a clear reason.
- Compare with the starting point without losing edits or task state. Reset a setting, a group or the whole design. Share a link that reopens the chosen view and design in a fresh browser. Keep old links useful. Include no form input or personal data. Export reusable design values that reproduce the changes outside the kit.

## Boundaries

Keep the zero-dependency Manaburn package, its tokens, self-hosted licensed faces, canonical marks, springs and original field. Keep the kit out of consumer runtime costs. Strict CSP, no third-party requests, live OS theme updates until overridden, no flash on reload, reduced motion, touch and keyboard throughout. No changes to consuming apps.

## Proof and review

Use one integrated playground. Preserve the first preview at `https://manaburn.misty-step.workers.dev/#kit` for comparison. The reviewed starting implementation is `manaburn-playground` at `7b9a23964cee00e191921bbcb4acbefa657a6b55`, still off master. Carry its working features and tests into a separate candidate based on current master. Deliver a distinct durable Cloudflare HTTPS preview at `/#kit` with only public assets. Respect the owner vote before merging.

All package tests pass without skips. A blind verifier from another model family compares the deployed Studio to the live homepage side by side at equal desktop and mobile widths. Record both, including motion. Show Studio in both themes, the field swapped independently, then one conspicuous custom design across all views, exercised components, individual resets, comparison, fresh-session link replay and applied export. Verify controls by visible effects and real tasks, including extreme settings, reduced motion and live OS changes. Provide the walkthrough and Light and Dark screenshots at 1440×900 and 390×844. Check legibility, 44px touch targets, no horizontal overflow and no console or CSP errors.
