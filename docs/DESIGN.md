# Portfolio design system

## Direction

- **Product.** Portfolio of Bagas Aditia, a full-stack engineer in Trenggalek who builds SIMRS and EMR modules and their integrations with BPJS and SatuSehat. Written for recruiters and other developers.
- **Character.** Exact, warm, a little nerdy-retro.
- **World.** Timestamped logs: the mIRC channel where it started, and the medical records and server logs of today. Warm paper for the page, night ink for the terminal.
- **Moments.** (1) The hero's live mIRC window with the mascot peeking over its top edge. (2) The wireframe-to-final slider in Selected work.
- **Signature.** Mono timestamps, like `[09:14]` and `09:14:32 WIB`. They appear in the mIRC log, the career meta and the live clock, and nowhere else.

## Color

One warm neutral ramp for the page, one night ramp for the terminal, the Story band and the closing card, and one accent.

| Role | Light (paper) | Dark (night) |
| --- | --- | --- |
| Page | `#f7f4ee` | `#161513` |
| Card | `#fdfbf7` | `#1c1a18` |
| Raised | `#efe9df` | `#262421` |
| Primary text | `#1f1b16` | `#efe9de` |
| Secondary text | `#5e554a` | `#aaa398` |
| Muted text | `#746b5f` | `#8a847a` |
| Hairline | primary at 8% | primary at 8% |

- Accent `#e11d74`: primary buttons, the current-role dot and selection only. As ink on paper use `#c2185f`. On night use `#f0609e`.
- Positive `#4cc38a` for the live-clock dot. Negative `#dc2626` for form errors.
- Inside the mIRC log, colors follow IRC meaning: joins in green `#7fbf8f`, nicks in accent, actions in amber `#c9a26b`, timestamps muted.
- The mascot is the only multi-colored element on the page.

## Type

- **Bricolage Grotesque** (variable, self-hosted) for everything, at weights 400 and 500.
- **JetBrains Mono** 400/500 (self-hosted, OFL) for timestamps, meta, tags and the terminal.
- Hero 64/40px, -0.03em. Section titles 48/32px, -0.03em. Body 16 to 19px. Meta 12px mono.
- Sentence case everywhere. No uppercase labels, no trailing periods on headings or buttons.

## Shape and space

- 4px grid. Sections 96px apart (64 on mobile). Container 1200px with 24/32px padding.
- Radius: tags 6, buttons and inputs 8, slider 12, cards 16, closing card 20.
- Depth: hairlines on paper, a small neutral shadow on cards, one soft shadow under the floating terminal.

## Icons

Lucide, inlined as a symbol sprite in `index.html`, 16px, stroke 1.5, in the color of their text role.

## Motion

- One curve, `cubic-bezier(0.22, 1, 0.36, 1)`. 160ms for hover and press, 400ms for entrances.
- Hover changes color or surface. Press scales to 0.98.
- One hero fade-and-rise on load. Sections reveal with an 8px rise.
- The mascot tracks the pointer and reacts on click. That is its only motion.
