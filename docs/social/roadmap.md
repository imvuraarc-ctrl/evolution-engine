# Social layer: proposed roadmap

Status: **proposed**. `lib/navigation.ts` (`roadmapPhases`) is **not** changed until the owner approves.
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
  forms, TAKE IT DOWN 48-hour flow, NCMEC reporting flow, terms and privacy policy reviewed by a lawyer.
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
4. Budget ceiling for the pilot (architecture §4: roughly $25–60/month at ≤100 people) and lawyer review.
5. US-only at launch.
