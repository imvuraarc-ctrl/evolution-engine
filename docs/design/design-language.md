# Evolution Engine design language: "Console 2050" (Design DNA v3, built on v2 "The Instrument")

Status: **approved by the owner; rolling out in stages.** Stage 1 (done): the console shell, the Companion Module with real
data, the start-up ritual with real checks, the Overview as the Home screen, and requests-this-minute on Settings. Every
other screen kept its old style inside a light display until its own stage; Stage 2 finished that (see §11a).
The tokens exist in `lib/design/tokens.ts` and the "Design DNA" sections of `app/globals.css`, and the hidden page `/design-preview`
shows them. Creative direction: [`2040-design-brief.md`](./2040-design-brief.md).

> Distinctive in look, familiar in use. Usability always wins over aesthetics.

**Thesis (v3, replaces v2's):** Evolution Engine is a home console for directing intelligence, as if a
beloved turn-of-the-millennium console maker had released its successor in 2050. The owner's reference
is the Sega Dreamcast; it is named **here and in the brief only**, never in the product (see the IP
boundary in section 0). v2's obsidian instrument becomes the *display*; v3 adds the *body* around it.


> **Update, 2026-12-27 (owner decision): the displays are champagne white, not obsidian black.** In the owner's words:
> "change the main color of the background of this website from black to champagne white". The values now in force are in
> `lib/design/tokens.ts` (`DNA_COLORS`): page `#f8f2e6`, cards `#fdf9f1`, ink text `#1f1d19`, deep signal colours, and a gold
> primary button (`goldFill`) with dark lettering. Meanings, type, layout, motion and the ceramic frame are unchanged. The
> dark values below live on as `NIGHT_COLORS` (`.dna-night`) for the Companion's window and the City at night. Where this
> document says "obsidian display", read "champagne white display".

## 0. Console 2050 at a glance (what v3 adds)

| Upgrade | In one line | Where |
| --- | --- | --- |
| Ceramic body, obsidian displays | The frame (rail, top bar, Companion surround) is warm ivory ceramic; content sits on obsidian displays set into it | §2 tokens, §5 materials, `dna-ceramic`, `dna-display`, `dna-polymer` |
| Tactility | Every control sits proud with a bottom-right shadow; pressing moves it 1px towards the shadow; five states on both surfaces | §5a, `dna-btn`, `dna-btn-ceramic`, `dna-tactile` |
| Companion Module | A small smoked-polymer status screen at the foot of the rail, real data only | §9a |
| Start-up ritual | The Meridian assembles in about a second while real checks run | §6a |
| Fourth voice: dot-matrix | Doto, for the Companion and the start-up only | §3 |
| Overview as Home | Big destination tiles with one real fact each (**needs owner approval**) | §9b |

**IP boundary (strict).** No logo or swirl, no orange as branding, no start-up sound, no typefaces of
the console, no console, controller or memory-unit shapes, no console brand names in the UI, assets, file
names or code identifiers. A unit test (`tests/design-tokens.test.mts`) fails if a brand name appears in
`app`, `components`, `lib`, `server`, `e2e`, `tests` or `public`. Everything drawn is original:
the Meridian, the ceramic forms and the Companion window are this project's own.

**Also never (v3 adds):** retro pixel art beyond the dot-matrix voice, toy-like or cartoonish elements,
mascots, chrome logo effects, anything resembling an existing console brand's marks.

## 1. What the app has today (inspection summary)

- **Styling system:** Tailwind CSS 4, tokens in an `@theme` block in `app/globals.css`. Light theme,
  violet accent, Geist sans and mono through `next/font/google` (self-hosted at build time). Shared
  components in `components/ui/` (button, card, tag, status badge, empty state, icon set of inline SVGs,
  skeleton, page header, budget details).
- **Shell:** left sidebar (Overview, Evolution Lab, Agents, Projects, Objectives, Activity, Settings),
  a top bar (workspace name, Guest), a mobile drawer, and a footer line.
- **Real data per page:**
  - Overview: headline, AI provider status, 3 workspace tiles, getting-started steps or "Up next", roadmap.
  - Lab: conversations, messages (chat or plan), budget diagnostics per reply, plan proposals.
  - Agents: Headquarters (5 counters, agent cards, run history, coordinations, change history), Tasks,
    Coordination, the agent detail page.
  - Projects and objectives: lists, details, forms.
  - Activity: the change log.
  - Settings: autonomy levels, AI providers, permission policy, limits.
- **Known inconsistencies to fix during migration:** the Overview has two primary buttons ("New project"
  and "Open Evolution Lab"). The Lab icon is a stock four-point sparkle. Status colours are generic
  green, amber and red.

### Every concept the app stores

| Concept | Real states (from the code) |
| --- | --- |
| Agent | `active`, `inactive`, `archived`; role: architect, researcher, planner, developer, designer, tester, coordinator, custom; provider/model pin |
| Agent task | `pending`, `queued`, `running`, `completed`, `failed`, `cancelled`; priority low/medium/high/urgent; attempts (max 3); dependencies; readiness reason |
| Coordination | `draft`, `proposed` ("Awaiting approval"), `active`, `completed`, `cancelled`; task limit 1–8 |
| Agent run | `running`, `succeeded`, `failed` (a failed run with error code `interrupted` is shown as Interrupted); purpose task / coordination plan / coordination report; duration; input and output tokens; budget diagnostics |
| Budget diagnostics | context window, estimated input tokens, reply token limit (null = refused), prompt characters, notes on what was shortened |
| Limits | 8 AI requests per minute; daily token budget (default 300,000), tokens used today |
| AI configuration | selected provider, configured or not, missing settings, model, issue text |
| Project | `active`, `on_hold`, `completed`, `archived` |
| Objective | `not_started`, `in_progress`, `blocked`, `completed`; priority; deadline; checklist |
| Conversation / message | chat or plan; message `complete` or `error`; plan proposal `proposed`, `accepted`, `dismissed` |
| Activity / agent events | who (you or an agent), what, when |

**Reserved for later phases. Not depicted anywhere, by design:** memory, learning or "evolution" of
agents, integrations and connected apps, autonomy beyond today's rules, money budgets, multiple
workspaces and members. **The app cannot know today:** whether the local model is reachable (no health
check exists; it only learns on the next request) and live provider latency. Both are listed under
proposals.

## 2. Colour: semantic light

### Tokens (Obsidian theme, the default)

| Token | Value | Role |
| --- | --- | --- |
| `base` | `#0d0e11` | Obsidian: the body of the instrument, page background |
| `raised` | `#15171b` | Cards, panels, the navigation rail |
| `overlay` | `#1d1f24` | Menus and dialogs: solid fallback under smoked glass |
| `ivory` | `#ebe5d8` | Primary text and content |
| `titanium` | `#a7abb2` | Secondary text, labels |
| `titaniumDim` | `#8b9098` | Tertiary text: timestamps, hints |
| `lineFaint` | `#24272d` | Hairline dividers (decorative only) |
| `lineStrong` | `#6c717a` | Control boundaries and gauge tracks (meets 3:1) |
| `gold` | `#d6b878` | **Human authority**: the one primary action, approvals, confirmations |
| `onGold` | `#1a150b` | Text on gold |
| `sapphire` | `#79a2ff` | **Machine at work**: live runs, replies being written |
| `amber` | `#eaa14e` | **Needs attention**: awaiting approval, shortened, near a limit |
| `oxide` | `#ea7a6c` | **Errors only** |

### Rules

1. **Gold means the owner decides.** Use it for the single primary action on a screen, approval and
   confirmation buttons, and the "You" mark in change history. Never use it for decoration, links,
   headings or the logo. A screen normally shows one gold element.
2. **Sapphire is the machine's voice.** (Amended by the owner, 2026-12-11.)
   - **Live:** glow, pulse, orbit and filled sapphire marks appear only while a model is working right
     now: a run in progress, a reply being generated, the slow pulse on the motif. Finished AI work is
     ivory, not blue.
   - **Static voice:** one thin, static sapphire edge marks a card written by the engine (feed cards,
     docs/social/feed.md). It never glows, never moves and is never filled; human cards carry the gold
     edge instead.
   - Apart from those two uses there is no blue on screen. A unit test keeps the sapphire classes to the
     live-work components and the engine-card edge.
3. **Amber means look here.** It marks a coordination awaiting approval, shortened context, a budget at
   80% or more, a blocked dependency, and setup that is missing.
4. **Oxide means something failed.** It marks failed runs, failed tasks, refused requests and form
   errors.
5. **Completed is calm, not green.** Done work is ivory with a filled mark and the word "Completed".
   Success needs no colour.
6. **Colour never works alone.** Every state also has a shape (the marks below) and a word.
7. **Focus** is a 2px ivory outline with a 2px offset, on every interactive element.
8. Theme structure: raw values live in `--color-dna-*`; components use semantic variables
   (`--dna-surface-*`, `--dna-text-*`, `--dna-signal-*`). A future Ivory theme redefines only the
   semantic variables under `[data-dna-theme="ivory"]`.

### Measured contrast (WCAG 2.x formula, computed by `lib/design/tokens.ts`, enforced by `tests/design-tokens.test.mts`)

| Foreground | Background | Use | Ratio | Minimum | Result |
| --- | --- | --- | --- | --- | --- |
| `ivory` #ebe5d8 | `base` #0d0e11 | Primary text | **15.38:1** | 4.5:1 | Pass |
| `titanium` #a7abb2 | `base` #0d0e11 | Secondary text | **8.37:1** | 4.5:1 | Pass |
| `titaniumDim` #8b9098 | `base` #0d0e11 | Tertiary text | **6.01:1** | 4.5:1 | Pass |
| `gold` #d6b878 | `base` #0d0e11 | Gold text and marks (human authority) | **10.10:1** | 4.5:1 | Pass |
| `sapphire` #79a2ff | `base` #0d0e11 | Sapphire text and marks (live AI work) | **7.74:1** | 4.5:1 | Pass |
| `amber` #eaa14e | `base` #0d0e11 | Amber text and marks (attention) | **8.92:1** | 4.5:1 | Pass |
| `oxide` #ea7a6c | `base` #0d0e11 | Error text and marks | **6.89:1** | 4.5:1 | Pass |
| `lineStrong` #6c717a | `base` #0d0e11 | Control boundaries, gauge tracks | **3.93:1** | 3:1 | Pass |
| `ivory` #ebe5d8 | `raised` #15171b | Primary text | **14.30:1** | 4.5:1 | Pass |
| `titanium` #a7abb2 | `raised` #15171b | Secondary text | **7.79:1** | 4.5:1 | Pass |
| `titaniumDim` #8b9098 | `raised` #15171b | Tertiary text | **5.59:1** | 4.5:1 | Pass |
| `gold` #d6b878 | `raised` #15171b | Gold text and marks (human authority) | **9.39:1** | 4.5:1 | Pass |
| `sapphire` #79a2ff | `raised` #15171b | Sapphire text and marks (live AI work) | **7.20:1** | 4.5:1 | Pass |
| `amber` #eaa14e | `raised` #15171b | Amber text and marks (attention) | **8.29:1** | 4.5:1 | Pass |
| `oxide` #ea7a6c | `raised` #15171b | Error text and marks | **6.41:1** | 4.5:1 | Pass |
| `lineStrong` #6c717a | `raised` #15171b | Control boundaries, gauge tracks | **3.66:1** | 3:1 | Pass |
| `ivory` #ebe5d8 | `overlay` #1d1f24 | Primary text | **13.14:1** | 4.5:1 | Pass |
| `titanium` #a7abb2 | `overlay` #1d1f24 | Secondary text | **7.15:1** | 4.5:1 | Pass |
| `titaniumDim` #8b9098 | `overlay` #1d1f24 | Tertiary text | **5.13:1** | 4.5:1 | Pass |
| `gold` #d6b878 | `overlay` #1d1f24 | Gold text and marks (human authority) | **8.63:1** | 4.5:1 | Pass |
| `sapphire` #79a2ff | `overlay` #1d1f24 | Sapphire text and marks (live AI work) | **6.61:1** | 4.5:1 | Pass |
| `amber` #eaa14e | `overlay` #1d1f24 | Amber text and marks (attention) | **7.62:1** | 4.5:1 | Pass |
| `oxide` #ea7a6c | `overlay` #1d1f24 | Error text and marks | **5.89:1** | 4.5:1 | Pass |
| `lineStrong` #6c717a | `overlay` #1d1f24 | Control boundaries, gauge tracks | **3.36:1** | 3:1 | Pass |
| `onGold` #1a150b | `gold` #d6b878 | Label on the gold primary button | **9.50:1** | 4.5:1 | Pass |
| `onCeramic` #1f1d19 | `ceramic` #e6e0d4 | Text on the console body | **12.80:1** | 4.5:1 | Pass |
| `titaniumOnCeramic` #4f5259 | `ceramic` #e6e0d4 | Secondary text on the body | **5.95:1** | 4.5:1 | Pass |
| `goldOnCeramic` #6d4f19 | `ceramic` #e6e0d4 | Human authority on the body | **5.74:1** | 4.5:1 | Pass |
| `sapphireOnCeramic` #2449b0 | `ceramic` #e6e0d4 | Live AI work on the body | **6.02:1** | 4.5:1 | Pass |
| `amberOnCeramic` #804507 | `ceramic` #e6e0d4 | Attention on the body | **5.76:1** | 4.5:1 | Pass |
| `oxideOnCeramic` #953125 | `ceramic` #e6e0d4 | Errors on the body | **5.82:1** | 4.5:1 | Pass |
| `lineOnCeramic` #6e7076 | `ceramic` #e6e0d4 | Control boundaries on the body | **3.77:1** | 3:1 | Pass |
| `onCeramic` #1f1d19 | `ceramicRaised` #f0ebe1 | Text on the console body | **14.16:1** | 4.5:1 | Pass |
| `titaniumOnCeramic` #4f5259 | `ceramicRaised` #f0ebe1 | Secondary text on the body | **6.59:1** | 4.5:1 | Pass |
| `goldOnCeramic` #6d4f19 | `ceramicRaised` #f0ebe1 | Human authority on the body | **6.35:1** | 4.5:1 | Pass |
| `sapphireOnCeramic` #2449b0 | `ceramicRaised` #f0ebe1 | Live AI work on the body | **6.66:1** | 4.5:1 | Pass |
| `amberOnCeramic` #804507 | `ceramicRaised` #f0ebe1 | Attention on the body | **6.38:1** | 4.5:1 | Pass |
| `oxideOnCeramic` #953125 | `ceramicRaised` #f0ebe1 | Errors on the body | **6.44:1** | 4.5:1 | Pass |
| `lineOnCeramic` #6e7076 | `ceramicRaised` #f0ebe1 | Control boundaries on the body | **4.17:1** | 3:1 | Pass |
| `onCeramic` #1f1d19 | `ceramicPressed` #d8d1c3 | Text on the console body | **11.08:1** | 4.5:1 | Pass |
| `titaniumOnCeramic` #4f5259 | `ceramicPressed` #d8d1c3 | Secondary text on the body | **5.15:1** | 4.5:1 | Pass |
| `goldOnCeramic` #6d4f19 | `ceramicPressed` #d8d1c3 | Human authority on the body | **4.97:1** | 4.5:1 | Pass |
| `sapphireOnCeramic` #2449b0 | `ceramicPressed` #d8d1c3 | Live AI work on the body | **5.21:1** | 4.5:1 | Pass |
| `amberOnCeramic` #804507 | `ceramicPressed` #d8d1c3 | Attention on the body | **4.99:1** | 4.5:1 | Pass |
| `oxideOnCeramic` #953125 | `ceramicPressed` #d8d1c3 | Errors on the body | **5.04:1** | 4.5:1 | Pass |
| `lineOnCeramic` #6e7076 | `ceramicPressed` #d8d1c3 | Control boundaries on the body | **3.26:1** | 3:1 | Pass |
| `base` #0d0e11 | `ceramic` #e6e0d4 | Display edge against the body | **14.68:1** | 3:1 | Pass |

Smoked-glass overlays are at least as dark as the `overlay` fallback (86% opacity over `base`), so their
contrast is at least what the table shows for `overlay`. The smoked-polymer Companion window is darker
than `raised` at every point (94–97% opacity, near-obsidian), so the `raised` rows apply to it.

**Ceramic tokens (v3).** `ceramic` #e6e0d4 (body), `ceramicRaised` #f0ebe1 (controls on the body),
`ceramicPressed` #d8d1c3 (held control, current page), `onCeramic` #1f1d19 (text), `titaniumOnCeramic`
#4f5259 (secondary text, titanium details), `lineOnCeramic` #6e7076 (control boundaries), and the four
signals deepened for the body: `goldOnCeramic` #6d4f19, `sapphireOnCeramic` #2449b0, `amberOnCeramic`
#804507, `oxideOnCeramic` #953125. Meanings never change with the surface. Focus on ceramic is a 2px
graphite (`onCeramic`) outline. All 47 pairs above pass; the lowest is 3.26:1 (a
boundary, minimum 3:1).

## 3. Typography: four voices

| Voice | Font | Licence | Job |
| --- | --- | --- | --- |
| Interface | **Instrument Sans** (variable, wght 400–700, wdth 75–100) | SIL Open Font License 1.1 | All interface text: navigation, labels, body, buttons |
| Display | **Cormorant Garamond** (variable, wght 300–700) | SIL Open Font License 1.1 | Page titles, empty-state titles, the Overview headline. Never controls or data, never below 25px |
| Instrument | **JetBrains Mono** (variable, wght 100–800) | SIL Open Font License 1.1 | Every number and measurement: tokens, durations, counts, times, IDs, model names. Always `tabular-nums` |
| Companion (v3) | **Doto** (variable, wght 100–900, ROND 0–100; used at 800, ROND 100) | SIL Open Font License 1.1 (checked in the built file: openfontlicense.org; © 2024 The Doto Project Authors) | **Only** the Companion Module and the start-up ritual. Uppercase, at least 14px. Round dots, never square pixels |

Why these fonts:
- **Instrument Sans** is a crisp Swiss-style grotesque with a narrower width axis, so it stays calm in
  dense tables.
- **Cormorant Garamond** brings Renaissance (Garamond) proportions for the rare display moments. Its
  high contrast only works large, which is why it is limited to display sizes.
- **JetBrains Mono** has unambiguous figures (slashed zero, distinct 1/l/I) and true tabular spacing,
  which suits the instrument cluster.

- **Doto** is a true dot-matrix face built from round dots (the ROND axis set to fully round), so it reads as
  a small display screen without becoming pixel art. It is limited to short words and numbers.

All four load through `next/font/google`. No package is needed, and the files are downloaded once at
build time and served by the app itself, so the browser never calls a font CDN. They are loaded only by
`/design-preview` for now, so other pages do not download them.

**Scale: one ratio, 1.25 (major third), on a 16px base.** 1.25 is steep enough to give clear hierarchy
with few sizes, and gentle enough for a data-heavy interface. The golden ratio (1.618) jumps from 16 to
26 to 42 px and leaves no size for dense labels. The same ratio sets the main layout split (5 : 4
columns) and the rail width (5 × 48 = 240px). Line heights snap to the 4px grid.

| Token | Size | Line height | Voice and use |
| --- | --- | --- | --- |
| `--dna-text-xs` | 0.8rem (12.8px) | 20px | Sans or mono: captions, tags, table data |
| `--dna-text-sm` | 1rem (16px) | 24px | Sans: body, controls |
| `--dna-text-md` | 1.25rem (20px) | 28px | Sans semibold: card titles |
| `--dna-text-lg` | 1.5625rem (25px) | 32px | Serif: section display, empty-state titles |
| `--dna-text-xl` | 1.953rem (31.25px) | 40px | Serif: page titles (mobile) |
| `--dna-text-2xl` | 2.441rem (39px) | 48px | Serif: page titles |
| `--dna-text-3xl` | 3.052rem (48.8px) | 56px | Serif: the Overview headline only |

Uppercase labels (section eyebrows) use sans 12.8px, weight 600, letter spacing 0.14em, `titanium`.

## 4. Space, radii, layout

- **Spacing** is a multiple of 4px: 4, 8, 12, 16, 20, 24, 32, 40, 48, 64, 80, 96 (`--dna-space-1` …
  `--dna-space-24`, where the number × 4 = px).
- **Ma (negative space):** overview screens use 48–64px between sections and 24–32px inside cards. Data
  areas (run history, tables) tighten to 8–12px rows.
- **Radii** are small, as on a precision object: 4px tags and marks, 8px controls, 12px cards, 16px
  overlays. No pill buttons.
- **Layout:**
  - Rail 240px.
  - Content width at most 1200px.
  - Overview: symmetrical, centred headline, 5 : 4 columns.
  - Working screens (Agents, Lab): asymmetric 5 : 4 (list : context).
  - Breakpoints: below 1024px the rail becomes a top bar with a Menu button; below 640px everything is
    one column.

## 5. Materials and light

One light source, **top-left**: highlights sit on the top and left edges, and shadows fall to the
bottom-right. At most three surface levels.

```css
/* base: the obsidian body, with a faint top-left light and grain (2.5% opacity) */
.dna-surface-base {
  background-color: var(--dna-surface-base);
  background-image:
    radial-gradient(120% 80% at 0% 0%, rgb(235 229 216 / 0.035), transparent 60%),
    var(--dna-grain); /* SVG noise tile, opacity 0.025 */
}

/* raised: brushed titanium through a hairline and a very subtle tonal gradient */
.dna-surface-raised {
  background: linear-gradient(135deg, #181a1f 0%, var(--dna-surface-raised) 45%, #131519 100%);
  border: 1px solid var(--dna-line-faint);
  box-shadow:
    inset 1px 1px 0 rgb(235 229 216 / 0.05),   /* top-left highlight */
    6px 10px 24px -14px rgb(0 0 0 / 0.65);     /* shadow to the bottom-right */
}

/* overlay: smoked glass, for menus, dialogs and popovers ONLY (small elements) */
.dna-surface-overlay {
  background: rgb(29 31 36 / 0.86);
  backdrop-filter: blur(12px) saturate(1.1);
  border: 1px solid rgb(167 171 178 / 0.18);
  box-shadow:
    inset 1px 1px 0 rgb(235 229 216 / 0.07),
    12px 20px 48px -16px rgb(0 0 0 / 0.7);
}
```

The full recipes are in the "Design DNA" sections of `app/globals.css` (`dna-surface-base`, `dna-surface-raised`,
`dna-surface-overlay`). No saturated gradients, no glowing borders, no decorative glow.

## 5b. Translucency (owner direction, replaces "glass only for overlays")

Glass is now allowed on the frame and the displays, under these controlled rules (tokens: `TRANSLUCENCY` and
`ENVIRONMENT` in `lib/design/tokens.ts`; CSS: the "Translucency" section of `app/globals.css`):

- **Frosted ceramic body.** The navigation rail, top bar and mobile menu are translucent ceramic polymer with backdrop
  blur (`dna-frame-rail`, `dna-frame-bar`). Content scrolling under the top bar shows through softly.
- **Smoked obsidian displays.** Converted displays are translucent obsidian, **without** blur (performance). Displays
  not yet converted keep the opaque light canvas.
- **The environment.** One fixed, quiet layer behind the app (`components/console/environment.tsx`): a warm stone
  ground, soft light pooling from the top-left, and faint line-work from the Meridian's construction (a 48-unit grid,
  concentric rings with one ticked ring, the axes and the -135° diagonal to a node). Static; no noise, no gradients
  beyond the light pool.
- **Semantic glow.** Only while real AI work is in progress (an agent run, or a Lab reply being generated: the
  Companion's own data), sapphire light diffuses through the panels from behind and tints the rail (at most 0.15). It
  fades in and out (400ms, opacity) and breathes slowly while work lasts. Gold and amber never glow. Reduced motion: a
  still tint, no fade or breathing.
- **Levels.** Three, chosen per browser (`data-translucency` on `<html>`). **Strong is the standard** (owner decision,
  2026-12-11); Settings → Appearance keeps Subtle / Medium / Strong as a permanent preference. Higher levels are more
  see-through and use clearer glass (less blur):

  | Level | Rail | Top bar | Display | Blur | Environment | Worst text contrast (rail / bar / display) |
  | --- | --- | --- | --- | --- | --- | --- |
  | Subtle | 0.92 | 0.96 | 0.97 | 20px | 55% | 5.08 / 5.31 / 5.69 |
  | Medium | 0.80 | 0.93 | 0.93 | 12px | 80% | 4.83 / 4.97 / 5.13 |
  | Strong | 0.66 | 0.90 | 0.90 | 6px | 100% | 4.51 / 4.67 / 4.71 |

  "Worst" is measured over white, the environment's lightest and darkest points, the glow at its brightest (and inside
  the rail), and, under the top bar, dark or violet content. Every text colour must reach 4.5:1 (unit test), and the e2e
  suites check every rendered text at each level, with and without the glow, in production and dev mode.
- **Solid when asked.** `prefers-reduced-transparency`, forced colours (Windows high contrast) and browsers without
  backdrop-filter get solid surfaces; forced colours also hide the environment and the glow.

## 5a. Tactility (v3)

Every control sits slightly proud of its surface with a soft shadow to the bottom-right, drawn on a
pseudo-element so only its **opacity** changes. Pressing moves the control **1px right and 1px down**
(towards the shadow, away from the top-left light) and fades the shadow: 120ms, `transform` and
`opacity` only, no bounce.

| State | Display (obsidian) | Body (ceramic) |
| --- | --- | --- |
| Rest | Gold primary or graphite secondary with a top-left inner highlight | Raised ceramic, titanium boundary (3.77:1) |
| Hover | A light overlay fades in (160ms) | A faint dark overlay fades in |
| Pressed | 1px into the surface, shadow at 20% | Same, and the face turns `ceramicPressed` |
| Focus | 2px ivory outline, 2px offset | 2px graphite outline, 2px offset |
| Disabled | 45% opacity, no hover or press, `not-allowed` cursor | Same |

Destination tiles (`dna-tactile`) press the same way. The preview's state matrix pins each state with
`data-hover`, `data-pressed` and `data-focus` so all of them can be seen at once.

## 6. Motion

| Token | Value | Use |
| --- | --- | --- |
| `--dna-ease` | `cubic-bezier(0.22, 1, 0.36, 1)` | The only easing (decelerating, no overshoot) |
| `--dna-dur-response` | 160ms (range 120–200) | Hover, press, toggles, focus |
| `--dna-dur-spatial` | 400ms (range 300–500) | Panels, dialogs, page transitions |
| `--dna-dur-live` | 2.4s pulse, 8s orbit | Ambient motion that shows live AI work |

- Only `opacity` and `transform` are animated.
- Ambient motion exists only while a run is in progress: the sapphire node orbits the motif and pulses
  slowly, and it stops as soon as the run ends. The continuous orbit uses linear timing; it is the one
  exception to the easing rule, because a steady orbit reads as "working" while an eased one reads as
  "arriving".
- **Reduced motion:** every animation is replaced by its end state. The live node stays still and
  sapphire, and the word "Running" carries the meaning. The "Design DNA v2" section of `app/globals.css` handles this in one
  `prefers-reduced-motion` block, and the existing global rule also applies.

## 6a. Start-up ritual (v3)

On the **first load in a browser session** (rollout: a `sessionStorage` flag), the Meridian assembles:
ring and centre scale in (420ms), the twelve ticks fade in one after another, and the node swings into
place at −135° (640ms). The check results appear underneath in the dot-matrix voice.

- **Real checks only** (built in rollout): database reachable; AI provider configured; for a local
  model, whether it answers (a small request to the local Ollama server, which costs nothing). No check
  for a cloud model, because that would need a paid call.
- About one second, and **never longer than the checks take**. A click or any key skips to the end.
- **Instant under reduced motion** (final state, no animation).
- A failed check is said plainly ("The local model did not answer. Start Ollama, then open the
  Evolution Lab again. Everything else works."), the headline reads "Ready, with one problem" in amber,
  and the app carries on.
- **No sound.** Optional interface sounds are a separate proposal, off by default.
- The preview's demo uses labelled sample results and makes no server calls.

## 7. The signature geometry: the Meridian

A precise ring with tick marks, a centre point, and **one node on the ring at the top-left**, the
direction the light comes from.

Construction on a 48-unit grid:

| Part | Geometry |
| --- | --- |
| Centre | (24, 24) |
| Ring | radius 16, stroke 1.5 |
| Ticks | 12 at 30° steps, between radius 19 and 21; the 4 cardinal ticks between radius 18 and 22 |
| Centre point | radius 1.75 |
| Node | radius 3.5, on the ring at −135° (top-left): (12.69, 12.69) |

Strokes are drawn at a constant 1.25px (32px and below) or 1.5px (above), whatever the size. Below 32px the ticks are dropped; at 24px and below the node grows to radius 5.5 and the centre to 2.5, so the mark still reads at 16px.

The node is the "point of attention": where the instrument is pointing.

| Use | How the Meridian appears |
| --- | --- |
| Logo mark | Ring, ticks, centre and node, all in ivory |
| Active navigation item | A small ring with the node, beside the label |
| Agent identity | The agent's Meridian; the node's angle is fixed per role (architect 0°, researcher 45°, … see `ROLE_ANGLE` in the preview code), so a role is recognisable before its label is read. The role is always written too |
| Agent at work | The node turns sapphire and orbits; with reduced motion it is still and the word "Running" is shown |
| Coordination | The coordinator is the centre; its tasks are nodes on the ring, each drawn with its status mark |
| Gauges | The ring becomes a dial: the ticks are the scale and the arc is the measured value |

## 8. Visual vocabulary (real data only)

Every state has a mark (shape), a colour, and a word. The marks are 12px SVGs drawn with 1.5px strokes.

### Agent

| State | Mark | Colour | Word |
| --- | --- | --- | --- |
| Active | Meridian, solid ring, node at the role angle | ivory ring, titanium ticks | Active |
| Inactive | Meridian with a dashed ring | titanium | Inactive |
| Archived | Ring only, no node or ticks | titanium dim | Archived |
| Running (any active agent with a run in progress) | Node orbits | sapphire node | Running |

### Task

| Status | Mark | Colour | Word |
| --- | --- | --- | --- |
| `pending` | Hollow circle | titanium | Pending |
| `queued` | Hollow circle with one tick at 12 o'clock | titanium | Queued |
| `running` | Filled circle with a pulsing halo | sapphire | Running |
| `completed` | Filled circle | ivory | Completed |
| `failed` | Circle with a short diagonal bar | oxide | Failed |
| `cancelled` | Circle with a horizontal bar | titanium dim | Cancelled |

- **Dependencies:** a 1px `lineStrong` connector from the prerequisite to the task, plus the text
  "After: …". A task waiting on unfinished work shows amber "Waiting for …"; a dependency that failed
  shows oxide.
- **Priority** is text, in mono uppercase (URGENT, HIGH, MEDIUM, LOW). Urgent is ivory and bold, never
  red: urgency is not an error.
- **Attempts** read like `2/3`, in mono.

### Coordination

| Status | Mark (Meridian) | Colour | Word |
| --- | --- | --- | --- |
| `draft` | Dashed ring, no task nodes | titanium | Draft |
| `proposed` | Ring with hollow task nodes, node at top-left amber | amber | Awaiting approval |
| `active` | Ring with task nodes in their own states | ivory ring | Active |
| `completed` | Closed ring with all nodes filled | ivory | Completed |
| `cancelled` | Ring with a gap at the top-left | titanium dim | Cancelled |

The approval button on a proposed coordination is gold (human authority).

### Run

A run is one row in the instrument cluster:
`[mark] purpose · agent · model (mono) · duration (mono) · tokens in/out (mono) · context gauge`.

| Outcome | Mark | Colour | Word |
| --- | --- | --- | --- |
| `running` | Orbiting node | sapphire | Running · `00:12` counting |
| `succeeded` | Filled circle | ivory | Succeeded |
| `failed` | Circle with a diagonal bar | oxide | Failed, with the error text |
| interrupted (`failed` + `interrupted`) | Broken ring (arc with a gap) | oxide | Interrupted: "The run took longer than allowed" |

### Gauges

- **Context gauge** (from budget diagnostics). It is a 270° Meridian dial whose ticks mark 25%, 50% and
  75% of the window.
  - Arc 1 (ivory): estimated input. Arc 2 (titanium, hatched): reply room. The rest is free.
  - The centre reads `3,512 / 8,192` in mono.
  - "Shortened" adds an amber tick at the cut point and the word "Shortened". "Refused" draws the
    needed arc past the end in oxide, with "Not sent: too large".
  - The compact form is a 4px linear bar with the same arcs.
- **Rate limit:** 8 tick marks around a small ring, one per request. Ticks used in the last minute are
  filled ivory, the rest stay hairline. At 7–8 used the label turns amber ("1 left this minute"). At the
  limit the words read "Wait a moment".
- **Daily token budget:** a linear gauge with `128,400 / 300,000` in mono. At 80% or more it is amber
  ("Near today's limit"); at 100% it is oxide ("Paused until midnight").
- **System health (what the app can genuinely know):** whether a provider is selected and configured,
  its label, the model (mono), the context window (mono), and any configuration issue.
  - Configured: ivory filled mark, "Ready".
  - Missing settings: amber, "Needs setup".
  - Invalid selection: oxide, with the issue text.
  - Nothing about reachability or latency is shown (see proposals).

## 9. Navigation

- The persistent left **instrument rail** keeps the same seven destinations, in the same order, with
  visible labels: Overview, Evolution Lab, Agents, Projects, Objectives, Activity, Settings.
- The active page is marked by a small Meridian (ring and node) and an ivory label. Other labels are
  titanium. No gold, because navigation is not a decision.
- Icons keep their familiar meaning, redrawn on the 1.5px stroke. The Lab's stock sparkle is replaced by
  a ring with a centre point (no "AI sparkle").
- Below 1024px the rail becomes a top bar with a "Menu" button that opens the same list.
- The page title is the first thing in the content area, in the serif. Each page has one gold primary
  action, top-right on desktop and full-width below the title on mobile.

## 9a. The Companion Module (v3)

A small, always-present status display at the foot of the navigation rail: a smoked-polymer window set
into the ceramic body. Words use the dot-matrix voice; small captions use the sans.

| Row | Rollout data source (real data only) | When absent |
| --- | --- | --- |
| Ready / Working | The agent run in progress (runs table). While it runs the Meridian orbits and pulses in sapphire, and the agent and elapsed time show | — |
| Context | The last AI call's input tokens against the context window (its stored budget diagnostics), as a mini bar (amber at 80%, oxide at 100%) | No AI call yet: row left out |
| Today | Tokens used today against the daily budget (the usage the server already counts), with a mini bar | — |
| Model | The configured model's name; "Ready" / "Offline" only for a local model, from the start-up check | Reachability unknown: only the name |

- **Collapsible:** a real button with `aria-expanded`; Enter and Space work.
- **Screen readers:** the dot-matrix text is hidden from them and replaced by a full sentence per value
  ("Last AI call used 2,310 of 8,192 context tokens.").
- **Missing values show nothing**, never a dash or a placeholder.
- **Narrow screens:** it folds into one line under the top bar and opens the same way.
- **Reserved:** a slot for future integrations (the console's "connected" promise) stays empty until
  integrations exist.

## 9b. Overview as a Home screen (v3, needs owner approval)

The Overview keeps its headline, its one gold action ("New project") and its Up next, Intelligence and
Roadmap cards. The proposal replaces the three statistics tiles with **six big destination tiles**
(Evolution Lab, Agents, Projects, Objectives, Activity, Settings), each with an icon, a large label and
one real fact ("7 open · 1 overdue" in amber). The destinations are exactly the navigation's; no
feature is added or removed, but the page's structure changes, so it needs approval.

## 10. Decisions and proposals

**Approved by the owner, built during rollout:** one gold button on the Overview (Lab link becomes
secondary); the ring-with-centre Lab icon instead of the sparkle; "requests used this minute" on Settings.

**Deferred until the owner reviews v3:** command palette (Ctrl+K); coordination orbit map. **Later:** the
Ivory (light) theme (tokens stay ready).

**Folded into v3:** the live-work strip (replaced by the Companion Module); the local-model health check
(becomes the start-up ritual's local-model check).

**Needs owner approval (new in v3):** ceramic body versus v2's full obsidian (both are in the preview);
Overview as a Home screen (§9b); optional interface sounds, off by default (not designed).

### v2 proposals as first written (kept for the record)

1. **Command palette (Ctrl+K).** Jump to any page, project or agent by typing, for faster navigation
   once there is more data. It adds a new interaction, so it needs approval.
2. **Live-work strip in the top bar.** Shows a run in progress from any page, with the orbiting
   sapphire node. Runs block today, so this matters only if runs become concurrent or long.
3. **Coordination orbit map.** An alternative view of a coordination: the coordinator at the centre, the
   tasks on its ring, dependencies as chords. It is a new view, so the current list stays the default.
4. **Local-model health check.** A light request to see if Ollama is reachable, which would let the
   health gauge show "Reachable". This is a new feature (a new request type), so it needs approval.
5. **Requests used this minute.** Shows the rate-limit gauge live on Settings and in the Lab. The data
   exists on the server but is not shown today.
6. **Ivory (light) theme.** The tokens are structured for it, but it is not built.

## 11. Migration plan (screen by screen, after owner approval)

Order: shared parts first, then from the screen people see most to the one they see least. Each step
is one commit, and the e2e suite (`npm run test:e2e`) must pass after each.

| # | Step | Risk | How it is protected |
| --- | --- | --- | --- |
| 1 | Load the four fonts in the root layout; switch the global tokens to Obsidian; restyle `components/ui` (button, card, tag, status badge, empty state, budget details, dialog) | Highest: every screen changes at once; contrast regressions | Token unit test (all pairs ≥ AA); e2e test 1 (every page loads without browser errors) plus a full-page screenshot of every screen for review |
| 2 | Shell: ceramic rail and top bar, obsidian display, mobile menu | Navigation must stay findable | e2e test 1 checks all 7 sidebar links by name and clicks one; add a 390px viewport run |
| 2a | Companion Module with real data: running run, last call's context, today's tokens, model name (server reads only, no new tables) | Showing a value the app does not have | Unit tests for each value's source and for "absent means hidden"; e2e: idle shows "Ready", a run shows "Working" |
| 2b | Start-up ritual with real checks: database, provider configured, local model answers (local only) | Blocking the app; a slow check | The overlay never waits past the checks; skip by click or key; e2e with reduced motion; a failed check test using the fake model server switched off |
| 3 | Overview (one gold action: "New project"; Lab link becomes secondary) | Losing a path to the Lab | e2e tests 1 and 2; screenshot review |
| 4 | Agents: Headquarters, agent cards with Meridian identity, run history rows, gauges | Status meaning must survive the colour change | e2e test 6 (starter team, run to completion) and test 8 (Retry rules) |
| 5 | Tasks and Coordination pages: status marks, dependency connectors, approval in gold | Approval flow | e2e test 7 (propose, approve, batches, final report) |
| 6 | Evolution Lab: messages, live reply state in sapphire, context gauge | Refusal and error states | e2e tests 3, 4, 5 (chat with Context details, refusal text, plan confirmation) |
| 7 | Projects, Objectives, Activity, Settings (limit gauges) | Forms and empty states | e2e tests 1 and 2 (empty states, create flows) |
| 8 | Remove the old violet tokens once nothing uses them | Leftover classes | `grep` for the old token names; lint; build |

The e2e tests find elements by role and visible text, not by colour or class, so a visual migration
does not break them unless a label or role changes. Any label change must update the test in the same
commit.

## 11a. Rollout progress

- **Stage 1 (done):** migration steps 2, 2a, 2b and 3, plus Settings' requests-this-minute row. The four fonts load in the
  root layout. The old violet tokens were not switched globally (step 1): instead the content display stays light for
  screens that have not moved over, and a moved-over screen marks its content `data-display="obsidian"` (`.console-display`
  in `app/globals.css`). This keeps every unconverted screen exactly as it was.
- **Translucency (owner direction, after Stage 1):** §5b. The owner chose Strong (2026-12-11); the switch stays in
  Settings → Appearance as a permanent preference (and in /design-preview).
- **Stage 2 (done, 2026-12-11):** step 4 onwards, in three groups: Agents, Tasks and Coordination; the Evolution Lab;
  Projects, Objectives, Activity and Settings. `components/ui` moved over with the first screen that needed each part.
  Step 8 removed the old violet tokens: the app's semantic colour names now resolve to the obsidian palette at the root,
  so every content display is obsidian. Screens keep their `data-display="obsidian"` marker (a unit test checks the
  layouts). Owner steer: the owner's Lab messages carry a gold hairline, and the Lab's only gold is "Apply plan".
- **Next:** Home & the engine's voice (docs/social/feed.md) moves navigation to the top bar; it is not started until the
  owner approves the preview.
- The guard test (`tests/design-tokens.test.mts`) lists the files allowed to use the `dna` tokens; each stage adds its
  screens there.

## 12. Where things are

- Console parts shared by the app and the preview: `components/console/` (Meridian, Companion Module, gauges, Lab icon,
  start-up visuals). Live data: `console-status.ts` and `live-companion.tsx` read `GET /api/console/status`;
  `startup-ritual.tsx` reads `GET /api/console/startup` (`server/services/console.ts`, read-only, no paid calls).
- Start-up demo (sample results): `app/design-preview/_components/startup.tsx`.
- Tokens (values and contrast): `lib/design/tokens.ts`, tested by `tests/design-tokens.test.mts`.
- CSS tokens, materials and motion: the "Design DNA" sections of `app/globals.css` (everything namespaced `dna-`; used by the console frame and moved-over screens only).
- Preview: `app/design-preview/` at `/design-preview`. It is not in the navigation, `noindex`, static,
  and makes no AI or database calls.
