# Evolution Engine: creative direction ("The Instrument")

This is the owner's creative direction for Evolution Engine's visual identity (Design DNA v2), saved
verbatim (sections 1–3 of the assignment). The implementable spec is
[`design-language.md`](./design-language.md). No earlier version of this brief had been saved, so there
is no `2040-design-brief-original.md`.

---

## 1. GOAL

Give Evolution Engine a visual identity so distinctive that a screenshot with
the logo removed is still recognisably Evolution Engine, while every screen
stays instantly usable by someone who has never seen it.

This task produces the design language and a hidden preview ONLY. Do not
restyle any existing screen. The owner reviews the preview before rollout.

## 2. PRIORITIES WHEN GOALS CONFLICT (highest first)

1. Every existing feature keeps working; the UI never implies a feature the
   app doesn't have.
2. Usability and accessibility (WCAG 2.2 AA, keyboard, reduced motion).
3. Coherence and restraint: one language everywhere, nothing decorative.
4. Originality and beauty.

Governing rule, to be copied word for word into CLAUDE.md:
"Distinctive in look, familiar in use. The identity — materials, light,
typography, motion, and how agents, tasks, coordination and system activity
are visualised — must be unmistakably original. Navigation and core
interactions must remain instantly learnable. An unconventional pattern is
allowed only if it is at least as easy to use as the familiar one it
replaces. Usability always wins over aesthetics."

## 3. CREATIVE DIRECTION

THESIS: Evolution Engine is a precision instrument for directing intelligence.
Think of the stillness of a Japanese studio, the proportion of a Renaissance
façade, the hand-finished detail of a luxury car interior, and the clarity of
a scientific instrument — expressed in digital materials, not copied
literally. One coherent object, not a collage. These are quality references
only: imitate no product, use no brand names in the UI or code.

### 3.1 SEMANTIC LIGHT (the signature). Colour carries meaning, never decoration:

- Obsidian / deep charcoal: the body of the instrument (backgrounds).
- Titanium / muted platinum: structure — hairline rules, borders, secondary
  text, inactive states.
- Warm ivory: primary text and content.
- Champagne gold = HUMAN AUTHORITY. Only for the owner's decisions: the
  single primary action on a screen, approvals, confirmations, things the
  owner created. Rare by design.
- Sapphire / restrained electric blue = MACHINE INTELLIGENCE AT WORK. Only for
  live AI activity: an agent run in progress, a reply being generated, live
  data. When nothing is running, there is almost no blue on screen.
- Amber = NEEDS ATTENTION: awaiting approval, context shortened, budget near
  its limit, warnings.
- Errors need one restrained, clearly distinct tone (e.g. a muted oxide red);
  add it to the palette for errors only.

Status is never colour-only: always pair with shape, icon or text.
Default theme: dark ("Obsidian"). Structure tokens so a light "Ivory" theme
can be added later; do not build the light theme now.

### 3.2 MATERIALS AND LIGHT

- At most three surface levels: base, raised, overlay.
- Smoked glass ONLY for overlays (menus, dialogs, popovers) — never for
  content areas. Keep backdrop blur small and limited to small elements.
- Brushed-titanium feel through hairline borders and very subtle tonal
  gradients, not textures that reduce legibility.
- One consistent, soft light source across the whole UI (e.g. from top-left):
  highlights and shadows always agree with it.
- Wabi-sabi: an optional, barely visible grain (≤3% opacity) on large
  surfaces, so the darkness feels like material rather than a flat screen.

### 3.3 PROPORTION AND SPACE

- 4px base unit; spacing scale on that unit.
- Major layout divisions and the type scale follow one consistent modular
  ratio (choose one, e.g. 1.25 or 1.618, and document why).
- Ma: generous negative space by default; density increases only where
  people scan data (tables, run history).
- Symmetry and calm for overview screens; purposeful asymmetry allowed in
  working areas.

### 3.4 TYPOGRAPHY — three voices, each with one job

- Swiss-style sans: all interface text.
- Refined editorial serif: display moments only (page titles, empty states,
  the Overview headline). Never for controls or data.
- Precise monospace with tabular figures: every number and measurement —
  tokens, durations, counts, times, IDs. This is the "instrument cluster".
- Fonts via next/font, self-hosted, OFL or similar open licence, no new npm
  dependency, no runtime CDN. Verify availability and licence; if any choice
  needs a dependency or has unclear licensing, STOP and propose options.

### 3.5 THE SIGNATURE GEOMETRY

Design ONE ownable geometric motif for Evolution Engine (for example a node
with an orbit, or a precise ring with tick marks), and use it consistently:
the logo mark, agent identity, coordination graphs, and gauges. It should be
simple enough to draw at 16px and rich enough to animate meaningfully.

### 3.6 MOTION — only to communicate

- UI responses 120–200ms; spatial transitions (panels, page changes)
  300–500ms; one easing family; no bounce.
- Ambient motion is allowed only to show live work (e.g. a slow blue pulse on
  the motif while an agent run is in progress) and stops when work stops.
- Respect prefers-reduced-motion everywhere (replace motion with instant
  state changes).
- 60fps: animate only opacity and transform.

### 3.7 VISUAL VOCABULARY — REAL DATA ONLY

First list every concept the app actually stores (read the code). At minimum
design how each of these looks, in every real state:

- Agent (active / inactive / archived; its role).
- Task (use the exact statuses in the code) and its dependencies.
- Coordination (use the exact statuses in the code: proposal → active →
  completed / cancelled, etc.).
- Run (succeeded / failed / interrupted; duration; tokens).
- Context usage: turn the existing token-budget diagnostics (estimate, window,
  reply room, shortened) into a precise instrument gauge.
- Rate limit and daily token budget as gauges.
- System health: only what the app can genuinely know today (e.g. provider
  configured, local model reachable). If it can't know something, don't show
  it; list it as a future idea.

Concepts with no real data yet (memory, learning/evolution, integrations,
autonomy levels): do NOT depict. List them in the spec as reserved for later
phases.

### 3.8 NAVIGATION — familiar structure, new character

- Keep a persistent left navigation with the same destinations, visible
  labels and order, so it's learnable at once. It may be restyled radically
  (e.g. a slim instrument rail with the signature motif marking the active
  page).
- Each page keeps one clear primary action (gold).
- Anything structurally new (command palette, spatial canvas, rearranged
  navigation, new pages) is a PROPOSAL marked "needs owner approval" — do
  not build it into the preview as if decided; show it separately, labeled.

### 3.9 NEVER

Neon, saturated gradients, glowing borders, HUD clutter, floating random
windows, glass on content, gamer aesthetics, decorative animation, fake
metrics, fake AI activity, stock "AI sparkle" icons.
