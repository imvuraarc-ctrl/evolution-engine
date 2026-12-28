# Social layer: proposed roadmap

Status: **approved by the owner on 2026-12-11** (decisions below). The app's roadmap (`lib/navigation.ts`,
`roadmapPhases`) and the README now show this order.

Phase 5's plan was **approved on 2026-12-26**, and its steps 1 to 4 are built in `city/`, not online:
[phase-5-plan.md](phase-5-plan.md).

## Approved 2026-12-13: browser sign-up, text-only routes, the carpet

The owner approved [roadmap-proposal-2026-12-13.md](roadmap-proposal-2026-12-13.md) in full:

- **(a)** Phase 5 (Accounts & cloud data) includes **browser sign-up and a Room for people with no engine
  installed**. Phase 5 grows from L to L+.
- **(b)** The first social release (Phase 6) includes **text-only routes**: "Take this route" brings someone's
  agent roles, instructions and plan into your workspace as drafts, and nothing executes beyond what agents can
  already do. **Executable routes** stay behind sandboxed execution and are Phase 8 (now "Executable routes &
  Waystations"). Phase 6 grows from L to L + M.
- **(c)** A browser-only person's **carpet**: their Room only at launch; an **in-browser model** as the free carpet
  once a performance test passes; a **hosted carpet** as the paid tier later (with Deploy & maintain), and nothing
  is bought without the owner's approval at the time.

| Phase | Name | Size | Depends on |
| --- | --- | --- | --- |
| 4 | Home & the engine's voice (in progress) | L | – |
| 5 | Accounts & cloud data, with browser sign-up and a Room without an engine | L+ | 4 |
| 6 | Social: Rooms & the City, with text-only routes | L + M | 5, launch gates |
| 7 | Sandboxed execution | L | 5 |
| 8 | Social: Executable routes & Waystations | M–L | 6, 7 |
| 9 | Social: Frequency & Encounters | M–L | 6 |
| 10 | Social: Joint rooms | M | 7, 8, 9 |
| 11 | Deploy & maintain (later: the hosted carpet as the paid tier) | L | 7 |
| 12 | Graduated autonomy | L | 11, 10 |
| 13 | Federation (optional) | L | 6–9 stable, moderation proven |
| spike | In-browser carpet performance test | S | any time after 5 |

The tables below are the earlier approved order (2026-12-11), kept for the record.

The plan for Phase 6 is written and **waiting for the owner's approval**: [phase-6-plan.md](phase-6-plan.md).

## Owner decision (2026-12-27): no lawyer review

A lawyer's review is no longer a step or a launch gate. Everything the law itself asks for stays in the plan
(privacy-and-safety §6), and the other launch gates are unchanged. The terms, the privacy notice and the answers to the
open legal questions will be researched from official sources and marked **not reviewed by a lawyer**. Older documents that
mention the review describe the plan as it was.

## Owner decision (2026-12-26): no replies

Posts have no replies or comments, in Rooms or in the City. What people can do with someone's post is use it ("Take this
route", Phase 6) or report it. Notes on the door stay: a note belongs to a Room, not to a post, and has no answers under
it. Private message threads between two people who both said yes to an introduction (Phase 9) are unchanged.

## Owner decisions (2026-12-11)

1. **Architecture: hybrid.** Each engine stays private on its own machine; only explicitly published content goes
   to one hosted, open-source City service. Federation stays a later, optional phase.
2. **Minimum age: 18+** at launch.
3. **First social release: Rooms + the City** (uploads, AI-chosen districts, the City and its list view,
   guestbooks, full safety tools). Caravans and Waystations come next, **after sandboxed execution protections
   exist**.
4. **Pilot hosting budget cap: $60 a month.** Nothing is purchased or signed up for without the owner's explicit
   approval at that time.
5. **US-only at launch.** (The lawyer's review decided here was dropped on 2026-12-27.)
6. Recommended order approved, with decision 3 applied: sandboxed execution moves ahead of caravans.

## Launch gates (all must be true before the social layer opens to the public)

- [ ] Terms, a privacy policy, the moderation process and the legal flows are written and live, and name a real legal
      owner (privacy-and-safety §6).
- [ ] Sign-up is limited to the United States, and to people 18 or older.
- [ ] Day-one safety is live: reporting, blocking, review queue, appeals, media scanning and hash matching, DMCA
      agent registered, TAKE IT DOWN 48-hour flow, NCMEC reporting flow.
- [ ] Hosting stays within the $60/month pilot cap, and every paid service was approved by the owner when bought.

## Approved order (as shown in the app)

| Phase | Name | Size | Depends on |
| --- | --- | --- | --- |
| done | Console 2050 Stage 2 and the Phase 3 close-out (2026-12-11) | M | – |
| 4 | Home & the engine's voice (feed.md) | L | owner review of /design-preview/home; migration v6 |
| 5 | Accounts & cloud data (sign-in, the hosted City service skeleton) | L | 4 |
| 6 | Social: Rooms & the City (the first social release) | L | 5, launch gates |
| 7 | Sandboxed execution | L | 5 |
| 8 | Social: Caravans & Waystations | L | 6, 7 |
| 9 | Social: Frequency & Encounters | M–L | 6 |
| 10 | Social: Joint rooms | M | 7, 8, 9 |
| 11 | Deploy & maintain | L | 7 |
| 12 | Graduated autonomy | L | 11, 10 |
| 13 | Federation (optional) | L | 6–9 stable, moderation proven |

### Approved (2026-12-11): Home & the engine's voice is Phase 4

The owner's direction "the feed is the soul" ([vision.md](vision.md#the-feed-is-the-soul), spec
[feed.md](feed.md)) is the next build after Stage 2 and the Phase 3 close-out (owner approval 2026-12-11). It would be
local-first, need no accounts, and come **before** Accounts & cloud data, so the City later plugs into an
existing feed:

| Phase | Name | Size | Depends on |
| --- | --- | --- | --- |
| done | Console 2050 Stage 2 and the Phase 3 close-out | M | – |
| **4 (new)** | **Home & the engine's voice**: top navigation, the feed, consent, "What the engine knows", the care card, the autonomous engine in three tiers (autonomous · policy · protected) with the `engine` permission actor | L | Stage 2; migration v6 approved |
| 5 | Accounts & cloud data | L | 4 |
| 6 | Social: Rooms & the City (adds "Publish to the City" per post and the Feed · Fly over switch) | L | 5, launch gates |
| 7–13 | Sandboxed execution, Caravans & Waystations, Frequency & Encounters, Joint rooms, Deploy & maintain, Graduated autonomy, Federation (each moves down by one) | – | as above |

`lib/navigation.ts` and the README follow this order once Stage 2 is pushed; `CURRENT_PHASE` stays 3.
Migration v6 (feed.md §E) is approved as a design and applied only when this phase is built, after a fresh,
verified backup of the main database.

The rest of this file is the proposal as first written, kept for the record.
Sizes are for one developer working with an AI assistant: **S** ≈ 1–2 weeks, **M** ≈ 3–5 weeks, **L** ≈ 6–10
weeks. They are estimates, not commitments.

## Today

- Phases 0–3 done. Console 2050 Stage 1 and translucency done; **Stage 2 on hold** for the owner's approval
  (translucency level stays at Medium until chosen).
- Existing later phases: 4 Accounts & cloud data, 5 Sandboxed execution, 6 Deploy & maintain, 7 Graduated
  autonomy.

## Recommended order

| # | Phase | What it delivers | Size | Depends on |
| --- | --- | --- | --- | --- |
| A | **Console 2050 Stage 2** | Agents, Tasks, Coordination, Lab, Projects, Objectives, Activity, Settings in the new look; old tokens removed | M | Owner approval |
| B | **Phase 4: Accounts & cloud data** | Sign-in, the hosted City service skeleton (architecture §2–4), Postgres, the engine ↔ City link, Settings → Sharing (empty), terms/privacy drafts | L | A (so new screens are built once, in the new look) |
| C | **Social 1: Rooms and the City (MVP)** | See below | L | B; legal minimum from privacy-and-safety §6 |
| D | **Social 2: The Route** | Caravans: redaction pipeline, preview, publish, import-for-review with supervised first run, lineage, impact; Waystations | L | C; benefits from 5 for safer imported runs |
| E | **Phase 5: Sandboxed execution** | Isolated environments: also makes running imported caravans safer | L | B |
| F | **Social 3: Frequency and Encounters** | Opt-in objective summaries, the Frequency dial, "steps ahead", Encounters with two-sided opt-in, introductions, messaging | M–L | C; matching needs enough people in the City |
| G | **Social 4: Joint rooms** | Shared objectives with every step approved by both people | M | D, E, F |
| H | **Phase 6: Deploy & maintain** | As planned | L | E |
| I | **Phase 7: Graduated autonomy** | As planned; must respect every social consent rule | L | H, G |
| J | **Federation (optional)** | ActivityPub so communities can run their own City | L | C–F stable, moderation proven |

Why this order: Stage 2 first so nothing is styled twice; accounts before anything social; the City and Rooms
first because people must have something to share and see before matching means anything; caravans next
because they are the unique value; Encounters once there are enough people to match; joint rooms last because
they need sandboxing and both sides' trust.

## The smallest valuable first release (MVP = Social 1)

**In:**
- City account (18+), handle, Room with story, photo album, diary entries and a Room song (modules and the
  material/light/Meridian-colour guardrails).
- Uploads (diary, photos, audio, short video) placed into districts by AI with "Why this?", movable by the
  person.
- The City: skyline at district level with **gold windows only** (no live engine work is public yet, so no
  sapphire, honestly) and the **list view**; Frequency dial **Off** (unranked by district and time) only.
- Guestbook ("notes on the door"), private visitor count.
- Safety day one: reporting, blocking, review queue, appeals, media scanning and hash matching, DMCA agent and
  forms, TAKE IT DOWN 48-hour flow, NCMEC reporting flow, terms and privacy policy.
- Settings → Sharing: everything shared, with remove buttons; account deletion and export.

**Out (later phases):** caravans and the Engine Shelf (D), Frequency ranking and Encounters (F), messaging
(F), joint rooms (G), federation (J).

Why this is valuable alone: people get a calm, ad-free, count-free home for their work and life, and the City
already lets them be found by craft without a follower graph. It also proves moderation and costs at small
scale before engines start trading workflows.

## Decisions needed before Phase B starts

1. Architecture: the hybrid (local engine + one open, hosted City, federation later).
2. Minimum age: 18+ at launch.
3. MVP scope as above (or move caravans into the MVP, adding ~L to it).
4. Budget ceiling for the pilot (architecture §4: roughly $25–60/month at ≤100 people).
5. US-only at launch.
