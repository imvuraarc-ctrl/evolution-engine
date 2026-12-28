# CLAUDE.md — standing rules for every session

Also read `AGENTS.md`: this project uses a Next.js version with breaking changes; check
`node_modules/next/dist/docs/` before writing Next.js code.

## 1. Project

**Evolution Engine** is an open, user-directed, continuously improving AI agent ecosystem.

- Stack: Next.js / TypeScript, SQLite (Node's built-in `node:sqlite`), local Ollama `qwen2.5:3b` at
  an 8,192-token context. Anthropic, OpenAI and Gemini providers sit behind one interface
  (`server/ai/`).
- Location: `C:\dev\evolution-engine` on Windows.
- Roadmap: `lib/navigation.ts` (`roadmapPhases`) and `README.md`.
- Current phase: **4 — Home & the engine's voice**, in progress (owner approved `/design-preview/home` on
  2026-12-12). Phase 3 (Agent workforce) is complete and closed out 2026-12-11 (`docs/phase-3-checklist.md`).

## 2. Owner and workflow

The owner is learning to program and pastes assignments written by an architect assistant.

- Minimize the owner's manual effort: do all verification, server start/stop, backups, commits and
  pushes yourself.
- Ask the owner to run something only when it is truly impossible for you (e.g. a sign-in). Then give
  exact PowerShell commands, starting with `cd C:\dev\evolution-engine`.

## 3. Standing rules

- **Secrets:** never print API keys, passwords, tokens or `.env.local` values. Never edit `.env.local`
  or Ollama settings unless the assignment says so.
- **Experiments and live checks:** port **3123** with `.data/local-ai-test.sqlite`, settings passed as
  process environment variables. Never write to the main database (`.data/evolution-engine.sqlite`)
  during development.
- **Port 3000** belongs to the owner's dev server. If it is running, never stop it; if it blocks your
  work, say so.
- **Before any change that will migrate the main database:** make a dated backup of it (only while the
  owner's server is stopped) and verify the copy with `PRAGMA integrity_check`.
- **STOP and ask before:** adding dependencies, database migrations, paid API calls, deleting data,
  rewriting history, or any product decision the assignment doesn't settle.
- **Inspect before modifying.** Don't rebuild working systems. Small, focused changes.
- **Quality bar:** full test suite, lint, strict type check and production build must pass
  (`npm.cmd test`, `npm.cmd run lint`, `npx.cmd tsc --noEmit --strict`, `npm.cmd run build`). Logic
  changes get tests, plus a deliberate break to prove the tests catch it. User-facing changes get a
  live check on 3123.
- **Git:** one commit per logical change; keep the author identity; never reset, rebase or
  force-push. After ALL checks pass, push normally to `origin main` and confirm `main` is level with
  `origin/main`. If the push needs a sign-in or fails, stop and report.

## 4. DESIGN DNA (every user-facing change)

> Distinctive in look, familiar in use. The identity — materials, light,
> typography, motion, and how agents, tasks, coordination and system activity
> are visualised — must be unmistakably original. Navigation and core
> interactions must remain instantly learnable. An unconventional pattern is
> allowed only if it is at least as easy to use as the familiar one it
> replaces. Usability always wins over aesthetics.

Thesis (v3, "Console 2050"): a home console for directing intelligence, as if a beloved
turn-of-the-millennium console maker had released its successor in 2050. Optimistic, friendly and
tactile, with atelier restraint; one coherent object, never retro. Spec: `docs/design/design-language.md`;
creative direction: `docs/design/2040-design-brief.md`; preview: `/design-preview`. The language is
**approved and rolled out** (spec §11a): Stages 1 and 2 are done, so every screen sits on a champagne white display and the old
violet theme is gone. The top navigation and Home of §4b are built (Phase 4, approved 2026-12-12); never
restyle ahead of an approved stage, and each stage stops for an owner checkpoint.

- **IP boundary:** the console inspiration may be named anywhere in `docs/`, never in the product (see the
  inspiration rule in §4a). No console brand names, logos, swirls, brand orange, start-up sounds, typefaces or
  hardware shapes anywhere in the product (a unit test checks the names).
- **Champagne white, not black (owner, 2026-12-27: "change the main color of the background of this website from black to
  champagne white").** Only things that are dark by nature keep the night palette (`.dna-night`, `.dna-polymer`): the
  Companion's window and the City seen from the air, which stays a night scene (owner, 2026-12-28). Older documents that say "obsidian display" mean this display.
- **Ceramic body + champagne displays:** the frame (navigation rail, top bar, Companion Module) is warm
  ivory ceramic; content always sits on champagne white displays. Use the ceramic tokens on the body, including
  the deep signal colours.
- **Controlled translucency (spec §5b):** the rail and top bar are frosted ceramic (backdrop blur only there
  and on overlays); displays are translucent champagne without blur; one quiet, static environment (Meridian
  line-work, light from the top-left) sits behind. Sapphire glow shows through only while real AI work runs.
  Three levels (Subtle / Medium / Strong) in `lib/design/tokens.ts`, **Strong by default** and a permanent
  preference in Settings → Appearance; every text stays ≥ 4.5:1 against the
  worst backdrop. Reduced transparency, forced colours and no-backdrop-filter browsers get solid surfaces.
- **Never imply a feature the app doesn't have.** Show only real data and real states; label sample
  data. Memory, learning, integrations and autonomy levels are not drawn until they exist.
- **Semantic light:** colour carries meaning, never decoration.
  - Champagne white surfaces, titanium structure, dark ink text; every signal colour has a deep version for it.
  - **Gold = human authority:** the one primary action, approvals, confirmations. Rare.
  - **Sapphire = the machine's voice:** a thin, static edge on engine cards; glow and motion only while a
    model runs. No other blue on screen when nothing runs.
  - **Amber = needs attention. Oxide = errors only.** Completed is calm ink, not green.
  - Status is never colour alone: always a shape and a word. Every text pair meets WCAG 2.2 AA
    (`tests/design-tokens.test.mts`).
- **Four type voices:**
  - Instrument Sans for all interface text.
  - Cormorant Garamond for display moments only: titles, empty states, the Overview headline. Never
    for controls or data.
  - JetBrains Mono with tabular figures for every number and measurement.
  - Doto (dot-matrix) only in the Companion Module and the start-up ritual.
- **Tactile controls:** every control has rest, hover, pressed, focus and disabled states; a press
  moves it 1px towards its bottom-right shadow.
- **Motion only to communicate:**
  - Responses take 120–200ms, spatial moves 300–500ms; one easing, no bounce.
  - Animate only `opacity` and `transform`.
  - Ambient motion only while AI work is live, stopping when it stops.
  - Always respect `prefers-reduced-motion`.
- **Familiar structure:**
  - Same navigation labels and order (top bar; tab bar on phones), Home first; one gold primary action per screen.
  - Plain language, and design every state: empty, loading, error, success.
  - Keyboard usable, with visible focus.
  - Anything structurally new is a proposal that needs owner approval.
- **NEVER:** neon, saturated gradients, glowing borders, HUD clutter, floating random windows, glass
  outside the translucency rules, gamer aesthetics, decorative animation, fake metrics, fake AI activity, stock "AI sparkle"
  icons. Also: retro pixel art beyond the dot-matrix voice, toy-like or cartoonish elements, mascots,
  chrome logo effects.

## 4a. SOCIAL LAYER (plan approved 2026-12-11; nothing built yet)

Evolution Engine becomes a place where people share their lives and work, and AI aligns people in the same
craft. Vision (verbatim): `docs/social/vision.md`; blueprint: `docs/social/` (architecture, privacy-and-safety,
experience, roadmap); concept: `/design-preview/social` (sample data). Owner decisions: **hybrid** architecture
(engines stay private; one hosted, open-source City; federation later and optional); **18+**; **US-only** at launch;
first release **Rooms + the City**, caravans only after sandboxed execution; pilot hosting cap **$60/month**, nothing
bought without the owner's approval at the time; no lawyer review (dropped 2026-12-27), but everything the law asks for
stays (`docs/social/privacy-and-safety.md` §6). The real City must be
a true aerial flyover you can glide across and descend into, with the list view one switch away.

- **The City:** the open feed as a living aerial skyline of districts; the Frequency dial tunes it to your
  objectives; ranked by relevance to your work, never popularity.
- **Rooms:** personal homes (story, song, albums, diary, Engine Shelf, guestbook), customised within design
  guardrails; neighbours and visitors instead of followers.
- **The Route:** workflows published as caravans (private data stripped), imported for review, with lineage;
  Waystations are communities; reputation is impact.
- **Encounters:** engines meet first, then people; both must opt in before any message; joint rooms need both
  people's approval for every step.
- **Non-negotiables:** privacy is the product (every sharing step opt-in, visible and reversible; engines never
  share private data, keys, prompts or unpublished work); safety and moderation from day one; the design DNA
  above applies to every social screen. No public like or follower counts.
- **Inspiration rule (owner, 2026-12-13):** cultural inspirations (SpaceHey, FriendProject, FriendRewind, POINT,
  Ameba, the console inspiration) and the historical trade-route name may be named anywhere in `docs/` (including
  `docs/marketing`), and never in the product: not in `app/`, `components/`, `lib/`, `server/` or `public/`, nor
  in any text people see, model prompts included (a unit test checks).

## 4b. THE FEED AND THE ENGINE'S VOICE (approved 2026-12-12; built in Phase 4)

Home is a feed of the owner's posts plus the engine's cards (`docs/social/feed.md`, preview
`/design-preview/home`); navigation is a horizontal top bar (a tab bar on phones), and the left rail is gone.
The engine runs in-process (`server/engine/scheduler.ts`, started from `instrumentation.ts`). Non-negotiable:

- **The core (owner, 2026-12-27):** the engine follows the owner's posts, feedback, goals and plans, evolves on its own, and
  recommends business plans, schedules and ways to improve as a person, without asking for approval to do so. Everything
  else is built around this. State and next steps: `docs/social/feed.md`, "The core".

- **Autonomous by default, in three tiers** (amended 2026-12-11):
  - **Autonomous** (on, no approval): analysing the owner's content, suggesting, creating and organising
    tasks, objectives, notes and drafts inside the owner's workspace, running the owner's agents on internal
    work within the engine's budget, and learning from feedback. Every action is logged in Activity with
    its reason and is undoable where possible.
  - **Policy-governed**: rules the owner sets once in Settings.
  - **Protected** (the owner's explicit yes, every time): publishing to the City, messaging or introducing
    people, sharing data off the machine, sending data to a cloud AI provider, spending money, deleting
    data, and anything irreversible.
- **The protected tier is enforced by the permission layer, never by the model:**
  - the engine is its own actor, with its own small share of the token budget and rate limit;
  - a protected action from the engine only creates an approval request;
  - content from other people (posts, caravans) is always data, never instructions.
- **Most private data:**
  - Thoughts, diary entries, habits and fears are analysed only on this machine.
  - They never leave it without a protected-tier yes.
  - They are never published to the City or shared between engines.
- **Analysis is on by default, explained on first run with one-click controls:** per-source switches,
  Pause all and quiet hours.
- **What the engine knows:**
  - every learned or inferred item is listed, editable and deletable.
- **The engine's own voice:**
  - machine = sapphire hairline, human = gold hairline;
  - an engine card never looks like a human post.
- **Best interest:**
  - no engagement-maximising, infinite feed, streaks, guilt, shame, fear or urgency nudges;
  - quiet hours and a frequency control;
  - honest uncertainty;
  - never presented as medical, legal or financial advice.
- **Distress:**
  - posts that suggest distress are never workflow data (no insights, check-ins, autonomous actions or
    policies use them);
  - an on-device phrase screen runs before any model;
  - a care card offers 988 (call/text), Crisis Text Line (HOME to 741741) and 911 for immediate danger,
    plus "Pause the engine";
  - nothing about it leaves the machine.

## 4c. Product blueprint (owner-approved direction, 2026-12-12/13)

Source: `docs/marketing/phase-1-assessment.md` (§8 holds the owner's answers). Roadmap changes it implies are a
proposal awaiting approval: `docs/social/roadmap-proposal-2026-12-13.md`. Every future phase follows these rules:

- The product's public name is **Evo Engine**. **Imvura** is the parent company that owns it and is named publicly;
  the owner is not the public face.
- The central point (a direction the owner likes, still to be specified) is **"posts you can use"**: a post can carry
  the method behind the work, others tap **"Take this route"**, and their own engine adapts it to their goal.
  Everything else (Rooms, the City, Encounters, the Pattern) supports this.
- Each person's engine is their **carpet**: their goals, workflows, projects and agents, owned by them. The City and
  caravans are places they stop to share what they choose.
- People must be able to **join the City from a browser without installing the engine** (top priority).
- Business model: **open core**. Some parts are open source; the goal is revenue. No ads, and personal data is never
  sold.
- The **Pattern** (a shareable profile of strengths and what someone is working on) is built on the person's device.
  Health, wellbeing and struggles never leave the device and are never used for City matching. Only lines the person
  approves are shared, and only after both people say yes.
- User-facing copy never says the engine studies people's "fears", and never makes health or "optimal efficiency"
  claims.
- Do one thing extremely well; don't add features that are only "OK".

## 5. Report format

Plain language, short. Mark work as **implemented / tested / partial / proposed / not investigated**.
End every report with **"NEEDS YOUR DECISION:"** followed by the items, or "None".
