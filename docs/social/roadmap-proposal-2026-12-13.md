# Roadmap proposal: what the product blueprint changes (2026-12-13)

Approved by the owner on 2026-12-13.

Status: **approved, all of (a), (b) and (c).** `lib/navigation.ts`, the README and [roadmap.md](roadmap.md) now
show it; `CURRENT_PHASE` stays 4. Source: the product blueprint in `CLAUDE.md` §4c and
`docs/marketing/phase-1-assessment.md` §8.

Labels: **Fact** = true of the code or docs today. **Recommendation** = a call for the owner to approve or change.
Sizes follow [roadmap.md](roadmap.md), for one developer working with an AI assistant: **S** ≈ 1–2 weeks,
**M** ≈ 3–5 weeks, **L** ≈ 6–10 weeks. They are estimates, not commitments.

## Where things stand (Fact)

- Phase 4 (Home & the engine's voice) is in progress; Phases 5–13 are as approved on 2026-12-11 (table in
  [roadmap.md](roadmap.md)).
- The approved architecture assumes every City member runs a local engine ([architecture.md](architecture.md)).
  Accounts are Phase 5, so they don't exist yet.
- Agents today produce text only: no tools, no web access, no code execution, no external actions
  (`docs/phase-3-checklist.md`).
- Caravans (publishing and importing workflows) are Phase 8, behind sandboxed execution (Phase 7).

## (a) Browser sign-up without an engine becomes part of Phase 5

**Recommendation.** Phase 5 (Accounts & cloud data) gains a browser-only City account: sign up, sign in, and a
Room, with no engine installed. Engine owners link their engine to the same kind of account.

| Part | Size | Depends on |
| --- | --- | --- |
| Browser City account (18+, US-only checks, sign-in, account deletion and export) | M | Phase 4 done |
| Linking a local engine to a City account (the engine ↔ City link already planned for Phase 5) | S–M | the account |
| A Room that works with no engine (story, posts, guestbook; no AI features) | S | the account; Phase 6's Room design |

Effect on size (Recommendation): Phase 5 grows from L to **L+** (about 2–3 weeks more). Phase 6 shrinks slightly,
because the basic Room is built in Phase 5. The launch gates (lawyer's review, safety stack, $60/month cap) are
unchanged (Fact), and browser sign-up widens what the lawyer must review: accounts for people who never install
anything.

## (b) Text-only routes move into the first public social release

**Recommendation.** A **text-only route** is a post's method: agent roles, their instructions and a plan of steps.
It carries nothing that executes beyond what agents can already do today (text only; Fact above). It moves into
the first social release (Phase 6) as the heart of "posts you can use". Executable routes, with tools or code,
stay behind sandboxed execution (Phase 7) and remain part of Phase 8.

| Part | Size | Depends on |
| --- | --- | --- |
| "Attach how I did it" on a post: the engine drafts the route from the person's own tasks, objectives and agents; the person reviews every line before it leaves (private data stripped, preview of exactly what is shared) | M | Phase 4 engine; Phase 5 account |
| "Take this route": imports the route for review; the person's engine adapts it to their own goal as tasks and agent drafts, nothing runs until they approve | M | the above; the permission layer (protected tier for anything leaving the machine) |
| Lineage, text-only: where a route travelled, shown without counts or rankings | S | the above |

Effect on size (Recommendation): Phase 6 grows from L to **L + M** (roughly 9–14 weeks), and Phase 8 shrinks to
executable routes and Waystations. The "magic moment" test from the assessment (§8) becomes Phase 6's acceptance
test: a stranger arrives from a link, taps "Take this route", and within about a minute has a plan adapted to
their own goal.

Risks (Recommendation): a text route can still carry prompt-injection text. Imported routes are data, never
instructions (CLAUDE.md §4b, Fact), and every imported step stays a draft until the person approves it.

## (c) What a browser-only person's "carpet" is

Three options (from the assessment §8; descriptions are Fact as written there, costs are estimates):

| Option | What the person gets | Privacy promise | Cost to run | Size to build |
| --- | --- | --- | --- | --- |
| 1. **Room only** | Post, visit, be found, take routes as plain text; the AI carpet comes when they install the engine | Unchanged: nothing private on our servers | Lowest; fits the $60 pilot cap | S (part of (a)) |
| 2. **Hosted carpet** | Their engine runs in the cloud: always on, every device, stronger models | Changes from "never leaves your machine" to "encrypted, exportable, yours" | Grows with AI use; beyond the $60 cap; needs the owner's approval for every paid service | L, plus a security review |
| 3. **In-browser carpet** | A small model runs inside the browser; data stays on the device | Kept | Low for us; slow on ordinary laptops and phones [VERIFY before committing] | M–L, after a performance test |

**The strategist's recommendation:** option 1 at launch; option 3 as the free carpet once it has been tested on
ordinary hardware; option 2 as the paid tier (the open-core revenue the blueprint calls for), never with ads and
never selling personal data.

Dependencies (Recommendation): option 1 lands with (a) in Phase 5. Option 3 needs a performance spike (S) before any
commitment, then its own phase after Phase 6. Option 2 needs Phase 11 (Deploy & maintain) for hosting, the lawyer's
review of storing private data, and the owner's budget approval.

## Proposed order if (a), (b) and (c) are approved

| Phase | Name | Size | Depends on |
| --- | --- | --- | --- |
| 4 | Home & the engine's voice (in progress) | L | – |
| 5 | Accounts & cloud data, **with browser sign-up and a Room without an engine** | L+ | 4 |
| 6 | Social: Rooms & the City, **with text-only routes ("Take this route")** | L + M | 5, launch gates |
| 7 | Sandboxed execution | L | 5 |
| 8 | Social: **executable routes** & Waystations | M–L | 6, 7 |
| 9 | Social: Frequency & Encounters (and later the Pattern, built on the device) | M–L | 6 |
| 10–13 | Joint rooms, Deploy & maintain (enables the hosted carpet), Graduated autonomy, Federation | as approved | as approved |
| spike | In-browser carpet performance test | S | any time after 5 |

## Decisions needed

1. Approve (a): browser sign-up and a Room without an engine in Phase 5.
2. Approve (b): text-only routes in Phase 6; executable routes stay behind sandboxing.
3. Choose (c): Room only at launch (recommended), with the in-browser carpet after a test and the hosted carpet as
   the paid tier.
4. On approval, `lib/navigation.ts` and the README are updated to match, in one commit.
