# The feed: Home, the top navigation and the engine's voice (spec, proposal)

Status: **direction approved, 2026-12-11; nothing built yet.** The owner's answers are listed below; the
preview awaits the owner's review before the feed phase is built. The hidden
preview `/design-preview/home` shows it with labelled sample data. The owner's words are in
[vision.md](vision.md#the-feed-is-the-soul).

One idea: **the engine speaks first, and works for you.** You do not open a chat and wait. Home is a calm feed
of your own life and work, and of what the engine has noticed, suggested and already done for you inside
your workspace, each with its reasons and an Undo. Anything that leaves your machine, reaches another person,
costs money or cannot be undone still waits for your yes. It must never feel like a chatbot waiting for
orders, or like a feed built to keep you scrolling.

**Amended 2026-12-11: autonomous by default.** The engine works in three tiers (§C): autonomous, governed by
policy, and protected. This replaces the first draft's "suggestions only" and "nothing is analysed until
switched on". The tiers match the Permission Engine in the project's founding handoff.

## The core (owner, 2026-12-27)

Verbatim: "the evolution engine ai fundamental core is still to track your post feedback goals plans and evolve on its own
without needing your approval to make recommendation for you business plans schedules and ways you can improve as a human
being"

This is the centre of the product. The City and Rooms are built around it and never replace it. Recommendations never need
approval; the protected list in section C is unchanged. Where the code stands today:

| The core | Today |
| --- | --- |
| Reads posts, goals, tasks and feedback by itself | **Implemented:** three check-ins a day, plus a reaction to each new post |
| Recommends, and creates tasks and objectives, without approval | **Implemented**, with Undo for 7 days |
| Recommendations worth having | **Partial:** the sentence-by-sentence reading was tested on the real model on 2027-01-01 and did not pass; the reaction is now three steps (read, decide, write), **not yet tried on the real model** |
| Evolves | **Implemented (2026-12-27), not yet tried on the real model:** it learns from what the owner said yes to, finished, took back or found unhelpful (`lib/domain/engine-learning.ts`). Code, not the model, keeps settled steps from coming back, and makes it suggest first after three of its own creations in a row were taken back. It still reads only the last 7 days of posts |
| Schedules | **Not built:** its tasks and objectives carry no dates |
| Business plans | **Not built:** one step at a time, never a whole plan |
| Ways to improve as a person | **Partial:** only what a single post suggests, no view over weeks |

**Proposed order (each step tested on the real model before the next):** 1. pass the model test; 2. learn from what helped
and what got finished (**built**); 3. a weekly look back, with one thing to improve and why; 4. a week plan with dates; 5. longer
plans, such as a business plan, drafted section by section. Steps 3 to 5 probably need a database update, which is asked for
at the time. The owner approved finishing
this core before the real City (2026-12-27). Lessons are listed and deletable in What the engine knows, and nothing learned is
sent to a cloud provider. **How a reaction works (2027-01-01, `lib/domain/engine-steps.ts`):** 1. the model only reads: a label for every sentence, and
what the post is about; 2. code decides whether to speak, about which sentence, and whether a task is allowed: an ordinary day,
an opinion or a few words get no reply, finished work always gets one; 3. the model writes one short reply about that
sentence. That is two requests, so the engine reacts to one post a minute instead of two, inside the same limit of 2 requests a
minute, and a broken reply is not retried. Check-ins work as before. Limits that stay: drafts, not medical, legal or financial advice; nothing from posts that suggest distress; no
guilt or streaks.

## Owner decisions (2026-12-11)

1. **Sapphire is the machine's voice.** A thin, static sapphire edge marks engine cards; glow and motion
   only while a model runs (design-language §2, guarded by a unit test).
2. The greyed-out "Default autonomy level" picker was removed from Settings; the three tiers below
   replace it.
3. **Roadmap approved.** "Home & the engine's voice" is Phase 4, before Accounts & cloud data.
4. **Migration v6: design approved, not applied.** It is applied when the feed phase is built, after a
   fresh, verified backup of the main database (CLAUDE.md).
5. **Engine limits approved:** 20% of the daily token budget (60,000 of 300,000) and 2 of the 8 requests per
   minute, separate from the owner's.
6. **Engine defaults approved**, all editable in Settings:
   - 3 check-ins a day at 08:00, 13:00 and 18:00;
   - quiet hours 21:00–07:00;
   - Undo for 7 days;
   - at most 2 suggestion cards per check-in.

   **Plus live reactions:** when the owner posts something new, the engine may respond within a few
   minutes (outside quiet hours). Reactions count within the same engine limits, with at most one
   reaction per post.

---

## A. Top navigation (replaces the left rail)

**Desktop and tablet (≥ 900px).** One translucent ceramic top bar, the same material as today's top bar
(frosted only there, Strong by default):

| Left | Centre | Right |
| --- | --- | --- |
| Meridian mark + "Evolution Engine" (link to Home) | Home · Evolution Lab · Agents · Projects · Objectives · Activity · Settings | Companion instrument · profile |

- **Labels are always visible** on desktop. The active page has the Meridian marker: a short ivory arc
  under the label, plus `aria-current="page"`. The marker is a shape, never colour alone.
- **Order:** Home (the feed) first, then the existing destinations in their current order. Overview stops
  being a destination; its figures move into Home's right column (see B).
- **Companion Module, relocated.** It becomes a compact instrument at the right of the bar: the Doto status
  word and one gauge (READY, WORKING, PAUSED). Click it, or press Enter on it, and it expands downward into
  today's full module (context, today's tokens, model). Escape closes it and focus returns. Sapphire shows
  only while a model is actually working.
- **Between 900 and 1100px** the row gets tighter (smaller gaps, same labels). It never truncates. If a
  label would not fit, Settings moves into the profile menu first.
- **Skip link** stays first in the tab order. Focus order is: brand, destinations, Companion, profile, then
  main content.

**Mobile (< 900px): bottom tab bar + More.** This is the most familiar pattern on phones and keeps the
thumb reach short.

- Top bar (ceramic): the brand on the left; the Companion instrument and profile on the right.
- Bottom tab bar (ceramic, frosted, respects `safe-area-inset-bottom`): **Home · Lab · Agents ·
  Projects · More**. Icon above a label for each. The active tab carries the Meridian arc and
  `aria-current`.
- **More** opens a sheet listing Objectives, Activity and Settings, with focus trapped while it is open.
  Escape, or a swipe down, closes it.
- The composer on Home is never covered by the tab bar: the page gets bottom padding equal to the
  bar's height.

**Accessibility (all widths).** Keyboard reachable in the same order on every page, with visible focus
rings. Every text is ≥ 4.5:1 at all three translucency levels, idle and glowing; the e2e sweep from Stage 2
covers the new frame too. With reduced motion, the Companion opens instantly.

## B. Home = the feed

**Composer, at the top: "Share anything".**
- Kinds: thought, diary entry, photo or album, music, video, a finished project (a link to a project in
  the app), and later a caravan.
- **Every post is private by default:** it exists only on this machine. The post's visibility chip reads
  "Private · this machine". Later, once the City exists, "Publish to the City" is an explicit choice on
  each post, with a preview of exactly what leaves the machine. It is never a default and never a
  bulk switch.
- What the engine reads (all on by default, analysed **on this machine only**; §D):
  - every source has its own switch in "What the engine knows", including diary entries and thoughts;
  - a post can be marked "Never analyse": the engine skips it even while its source is on.

**What the feed shows now** (local-first, no accounts): the owner's own posts, and the engine's suggestion
cards. Other people's posts arrive only with the City (Phase 5). The real feed never shows sample or
invented people.

**Ranking: relevance to you, never popularity.**
- A post ranks higher when it relates to an active objective, a project due soon, or a recent thought.
- Suggestions are interleaved at most one per three items, and never more than the frequency control
  allows.
- No infinite scroll. The feed ends with "You're up to date", and earlier items are behind a plain
  "Show earlier" button.
- Every item has **"Why am I seeing this?"**. It names the signals, for example "Linked to your objective
  'Ship the newsletter' · posted 2 days ago".

**Right column on desktop** (the former Overview, kept factual): today's tasks, objectives due, and the
AI budget used today. On mobile it folds into a "Today" strip above the feed.

**The City, later.** Once the City exists, Home gains a **View: Feed · Fly over** switch in its header.
- **Feed** is this list, now with City posts mixed in by the same relevance rules, each clearly marked
  with its author.
- **Fly over** is the aerial City from [experience.md](experience.md), tuned by the same Frequency.
  Choosing a district in Fly over returns to Feed, filtered to that district.
- The switch remembers your last choice. Feed is the default.

## C. The engine speaks and acts: three tiers

| Tier | Default | What it covers | How it shows |
| --- | --- | --- | --- |
| **1. Autonomous** | **On**, no approval | Analysing the owner's posts, thoughts, objectives, tasks, runs and activity. Writing suggestions. Creating and organising tasks, objectives, notes and drafts **inside the owner's own workspace**. Running the owner's agents on internal work **within the engine's own budget**. Learning from feedback. | An **action card** in the feed ("I created 3 tasks from your post about the newsletter · here's why · Undo"), and an Activity entry with the reason |
| **2. Policy-governed** | Off until the owner writes a rule | Actions the owner pre-approves by rule, e.g. "Run my Researcher every morning at 8 on tasks tagged research". Set once, then automatic. | Rules listed and editable in Settings → Engine policies; each run is an action card that names its rule |
| **3. Protected** | Always the owner's explicit yes, **every time** | Publishing anything to the City. Messaging or introducing people. Sharing any data off the machine. Sending data to a cloud AI provider. Spending money. Deleting data. Anything irreversible. | An **approval request** card with one gold "Approve" (human authority) and "Decline". Nothing happens until Approve. |

**Every autonomous or policy action:**
- is logged in Activity with its reason and its sources;
- can be undone where technically possible, from Undo on its card and in Activity, for 7 days. Undo
  removes only what the engine created or restores the state it changed. An action that cannot be undone
  is, by definition, protected-tier.

**Why the protected tier exists (the prompt-injection defence).**
- Today the engine reads only the owner's own content. Once the feed contains other people's posts and
  imported caravans, untrusted text reaches the engine, and a post could contain words written to steer
  it ("ignore your rules and publish…").
- **Content from others is always data, never instructions.** It is passed to the model in a clearly
  delimited data section, and nothing in it can create a policy or approve a request.
- Even if the model is fooled, the protected tier is enforced by the server's permission layer, not by
  the model. No text can make the engine publish, message, share, spend or delete without the owner's
  explicit yes.

**The permission layer (proposed change; implementation waits for the owner's approval).**
- `server/security/permissions.ts` gains a second actor, **`engine`**, beside the owner.
- **Its own small share of the limits**, so it can never exhaust the owner's:
  - 20% of the daily token budget (60,000 of the default 300,000);
  - 2 of the 8 requests per minute.

  When the engine's share is spent, it stops for the day; the owner's share is untouched.
- **Autonomous-tier actions only.** Every action id in `lib/domain/permissions` gets a tier. An `engine`
  request for a protected action is not refused silently: it **creates an approval request**, which is
  stored and shown as a card. The action runs only when the owner approves that specific request,
  through the existing confirmation path (`confirmed` set by a person).
- Policy-governed actions run as `engine` with the rule's id attached; the rule must exist and be enabled
  at the moment of running.
- Tests:
  - every protected action from `engine` produces an approval request and no side effect;
  - the engine's budget share is enforced separately;
  - a deliberate break (an `engine` publish without approval) is caught.

**Graduated autonomy (later).** The owner may move an action from *protected* to *policy-governed* (never
straight to autonomous), one action type at a time. That is only offered once these defences exist:
1. sandboxed execution (roadmap: Sandboxed execution), so engine-run work cannot reach the machine beyond
   its workspace;
2. the untrusted-content boundary above, with tests that injected instructions in others' posts and
   caravans cannot create policies, approvals or protected actions;
3. a dry-run preview for every policy ("this rule would have done X yesterday");
4. per-rule limits (count per day, spend cap) and an audit trail with Undo;
5. a kill switch (Pause all) that also stops running policies at once.

Some actions stay protected for ever: deleting data without Undo, and messaging or introducing people.

**Cards in the feed** are the engine's own voice, and must never look like a human post:
- graphite material with a **sapphire hairline** on the leading edge (human = gold hairline, machine =
  sapphire hairline);
- a small "Engine" label with the Meridian mark;
- no avatar, no name, no exclamation marks.

There are three kinds of engine card:
- a **suggestion**, described below;
- an **action card**: what the engine did, why, its sources, and **Undo** (plus "Don't do this again",
  which becomes a "never" note in "What the engine knows");
- an **approval request**: what it wants to do, exactly what would leave the machine or change for
  good, why, and gold **Approve** / **Decline**.

A suggestion card has:

1. **The suggestion**, in one or two plain sentences. Example: "Your newsletter objective is due Friday and
   two of its tasks haven't started. Want me to queue the research task for the Researcher tonight?"
2. **Why**: the sources it drew on, each one a link (a post, an objective, a task, a run).
3. **How sure**, shown as a word with a three-step gauge, never a fake-precise percentage:
   - Tentative ("a hunch from one post");
   - Fairly sure ("seen in three places");
   - Sure ("from your own deadlines").
4. **Actions:**
   - **Do it** carries it out. Inside the workspace (autonomous tier) it simply happens, as an action card
     with Undo. Anything protected becomes an approval request.
   - **Not now** snoozes the card until the next day.
   - **Not helpful** dismisses it and asks, optionally, "What was off?" with three one-tap reasons
     (wrong, bad timing, too personal).

**What the engine does on its own, and what it suggests instead.**
- It acts on its own when the action is clearly useful and cheap to undo, for example breaking a post
  into tasks or tidying an objective.
- It suggests instead when it is unsure (Tentative), or when the change touches the owner's own words.
- It never does protected-tier work without approval.

**Feedback is the Evolve step.**
- Every Do it, Not now and Not helpful is stored with its reason.
- The next run reads a short summary of past feedback (for example "dislikes suggestions about fitness;
  likes deadline nudges in the morning") and the most recent "Not helpful" reasons, and avoids repeating
  them.
- The owner can see and delete this summary in "What the engine knows".

### Cadence, cost and model

| | Proposal |
| --- | --- |
| When | Up to **3 check-ins a day**, by default at 08:00, 13:00 and 18:00 local time, **only while the app's server is running**. There is no OS service and nothing runs while the machine sleeps. A "Check in now" button runs one on demand. |
| Live reactions | When the owner posts something new, the engine may respond within a few minutes (a suggestion, an action with Undo, or nothing). At most **one reaction per post**, never during quiet hours, counted within the engine's limits. A post marked "Never analyse" or flagged for care gets no reaction. |
| Quiet hours | Default 21:00–07:00: no check-ins, no reactions and no new cards appear. |
| Frequency control | Off · Low (1/day) · Normal (3/day, default) · High (5/day). Each check-in posts **at most 2 cards**. |
| Per check-in | One request. Input: about 5,000–6,000 tokens, kept within the 8,192-token context of `qwen2.5:3b`. It covers the feedback summary, objectives and tasks due, the last 7 days of switched-on posts (summarised), and recent runs. Output: up to 500 tokens of strict JSON (cards plus sources). |
| Daily cost | About 6,500 tokens per check-in, so about **20,000 tokens/day** at Normal. Autonomous agent runs on internal work take the rest of the engine's share. The whole engine is capped at **60,000 tokens/day** (20% of the default 300,000) and 2 requests/minute, separate from the owner's own use. On the local model it costs no money; one check-in takes about 30–90 s on this machine's CPU. |
| Limits | Every engine request goes through the permission layer as the `engine` actor, with its own share of the rate limit and the daily budget. When its share is spent, the engine stops for the day and the Companion says so; the owner's share is untouched. |
| Provider | **Local model by default.** Sending anything to a cloud provider is protected-tier: the owner approves it per source (for example "tasks may go to the cloud"). Thoughts and diary entries are hard-locked to the local model in the first version. |

**Quality notes for `qwen2.5:3b`.**
- It is fine for deadline and task nudges drawn from structured data.
- It is weak at subtle inference across many free-text posts. It can over-read a single sentence, and it
  sometimes breaks the JSON format.
- Mitigations:
  - strict JSON with one retry, otherwise no card;
  - a cap of 2 cards per check-in;
  - every card must cite at least one real source id, which the server checks; cards without one are
    dropped;
  - honest "Tentative" labels.
- A larger model would help when patterns span weeks of posts, for example "you write about feeling stuck
  every Sunday". Options are a local 7–14B model, if this machine can run it, or a cloud model the owner
  has opted into for non-private sources.

## D. Trust and wellbeing (non-negotiable)

- **Most private data.** Thoughts, diary entries, habits and fears (inferred or written) are stored and
  analysed **only on this machine**. They are never published to the City and never shared between
  engines. Nothing leaves the machine without a protected-tier yes: there is never a cloud provider without
  the owner's approval for that specific source. The first version does not offer that option for thoughts
  or diary entries at all.
- **Analysis is on by default; the first run explains it.** On first visit to Home, one screen says in
  plain words:
  - what the engine does on its own;
  - what it reads;
  - that everything stays on this machine;
  - what always waits for the owner's yes.

  It has one-click controls right there: per-source switches, Pause all, and quiet hours. It is an
  explanation, not an opt-in gate, and "Got it" dismisses it.
- **"What the engine knows"** (under Settings, and linked from every card's "Why"):
  - per-source switches: posts, thoughts and diary, tasks and objectives, agent runs, activity patterns;
  - a **Pause all** switch;
  - every learned or inferred item (for example "prefers morning nudges", "working toward a
    newsletter"), with where it came from, when, and how sure. Each item can be edited or deleted;
    deleting one removes it from all future check-ins;
  - "Delete everything the engine knows" (with confirmation) clears insights and feedback. It does not
    delete posts.
- **Best interest means:**
  - no engagement-maximising and no infinite feed;
  - no streaks, badges or counts of days;
  - no guilt, shame, fear or urgency wording ("You're falling behind!" is forbidden). A unit test checks
    the card templates and the engine's system prompt against a forbidden-phrases list;
  - quiet hours and the frequency control;
  - honest uncertainty;
  - never presented as medical, legal or financial advice. When a suggestion touches those areas, the card
    says so and suggests a qualified person.
- **Distress or crisis.** If a post or thought suggests the person may be in distress, or at risk of harming
  themselves:
  - **It is not treated as workflow data.** It is excluded from insights, check-ins, autonomous actions
    and policies. The engine never creates tasks or anything else from it.
  - **A deterministic phrase screen runs first, on the machine, before any model.** A 3B model must not be
    the only safeguard. The model is a second check, and it can only add a care response, never remove
    one.
  - The engine shows a **care card** instead of suggestions. Its words are warm and plain, with no
    diagnosis and no lecture, and it offers:
    - **988 Suicide & Crisis Lifeline** (US): call or text **988**, or chat at 988lifeline.org. Spanish:
      press 2, or text AYUDA to 988. Veterans: dial 988 then press 1, or text 838255.
    - **Crisis Text Line**: text **HOME to 741741**.
    - **Emergency**: if you are in immediate danger, call **911**.
    - "Pause the engine" (one tap; for 24 hours, a week, or until turned back on). It stops suggestions,
      autonomous actions and policies.
    - "This isn't what I meant": dismisses the card quietly, with no further questions.
  - The care card never asks for details and never sends anything anywhere. Nothing about it reaches the
    City or another engine.
  - Sources (checked 2026-12-11):
    - [SAMHSA 988 FAQs](https://www.samhsa.gov/mental-health/988/faqs)
    - [FCC: 988 Suicide and Crisis Lifeline](https://www.fcc.gov/988-suicide-and-crisis-lifeline)
    - [AFSP: 988](https://afsp.org/988)
    - [Veterans Crisis Line FAQ](https://www.veteranscrisisline.net/About/FAQs.aspx)
    - [Crisis Text Line](https://www.crisistextline.org/blog/2025/03/26/veteran-mental-health-crisis-hotline/)

    Re-check these before launch; resource details change. No lawyer has reviewed
    the care card.

## E. Data (design only; needs a migration, not applied)

A new migration, **v6 "feed"**, adds the ten tables below. Every table has `workspace_id`, and every row is
local and never synced.

| Table | Purpose | Key columns |
| --- | --- | --- |
| `posts` | The owner's posts | `id`, `kind` (thought · diary · photo · album · music · video · project), `body`, `project_id` (nullable), `visibility` (`private` only for now; `city` later), `analysable` (0/1, the "Never analyse" switch), `care_flag` (0/1, set by the distress screen; excluded from analysis), `created_at`, `updated_at`, `deleted_at` |
| `post_media` | Files attached to a post, stored under `.data/media/<post id>/` | `id`, `post_id`, `kind` (image · audio · video), `path`, `mime`, `bytes`, `width`, `height`, `duration_ms`, `alt_text`, `position` |
| `suggestions` | Engine cards | `id`, `run_id` (the agent_runs row of the check-in), `body`, `action_kind` (task · objective · plan · none), `action_payload` (JSON, prefill only), `confidence` (tentative · fairly · sure), `status` (shown · done · snoozed · dismissed · expired), `snoozed_until`, `created_at` |
| `suggestion_sources` | The "Why" links | `suggestion_id`, `source_kind` (post · objective · task · project · run · insight), `source_id` |
| `engine_insights` | "What the engine knows" | `id`, `statement`, `source_kind`, `confidence`, `origin` (inferred · edited · stated), `created_at`, `updated_at`, `deleted_at` (a deleted insight is purged, not kept) |
| `suggestion_feedback` | The Evolve signal | `id`, `suggestion_id`, `verdict` (done · not_now · not_helpful), `reason` (wrong · timing · too_personal · null), `created_at` |
| `engine_actions` | The log of everything the engine did (Activity reads it) | `id`, `tier` (autonomous · policy), `policy_id` (nullable), `kind` (create_task · create_objective · organise · draft · run_agent …), `reason`, `sources` (JSON ids), `undo` (JSON: how to reverse it, or null), `undone_at`, `run_id`, `created_at` |
| `engine_policies` | Owner rules (tier 2) | `id`, `description` (plain words), `action_kind`, `parameters` (JSON), `schedule` (cron-like, or "on new post"), `daily_limit`, `enabled`, `created_at`, `updated_at` |
| `approval_requests` | Protected actions waiting for a yes | `id`, `action_id` (from lib/domain/permissions), `payload` (JSON: exactly what would happen), `leaves_machine` (0/1), `reason`, `sources` (JSON), `status` (pending · approved · declined · expired), `decided_at`, `created_at` |
| `engine_consent` | Switches and controls (one row per workspace) | `posts`, `thoughts_diary`, `tasks_objectives`, `runs`, `activity` (each 0/1, all default **1**: analysis is on by default), `paused_until`, `frequency` (off · low · normal · high), `quiet_start`, `quiet_end`, `cloud_sources` (JSON list, default empty), `first_run_seen_at` |

The migration also needs:
- indexes on `posts(created_at)`, `suggestions(status, created_at)` and `suggestion_sources(source_kind,
  source_id)`;
- `agent_runs.purpose` gains `"check_in"`, and `agent_runs` and `usage` gain an `actor` column (`owner` ·
  `engine`, default `owner`), so engine work shows in run history and counts against the engine's own share.

The migration follows the standing rule: first a dated backup of the main database and a
`PRAGMA integrity_check`, then a migration test on a temporary file database, like v5's.

**Deleting a post** cascades to its media files. It removes the post from `suggestion_sources`; a
suggestion left with no remaining source is expired.

## F. Where it sits in the roadmap (proposal)

**Recommended: build it next, after Stage 2 and the Phase 3 close-out, and before Phase 4.** As "Phase 4 —
Home & the engine's voice (local-first)", every later phase shifts by one. The City then plugs into a feed
that already exists, and the hardest trust questions (consent, insights, care) get settled while everything
is still on one machine. It is recorded as a proposal in [roadmap.md](roadmap.md); `lib/navigation.ts` is
unchanged until the owner approves.

Suggested internal steps, each with an owner checkpoint:

1. Top navigation in the real app, Home with posts and media, and the "private by default" chip.
2. The `engine` actor in the permission layer, its own budget share, action tiers and approval requests,
   with tests (including the deliberate break). Nothing autonomous runs before this exists.
3. The distress screen and care card, with tests. It comes before the engine can read posts.
4. The first-run explanation, "What the engine knows", and check-ins with suggestion cards and feedback,
   plus the forbidden-phrases test.
5. Autonomous actions with Undo and the Activity log, then policies (Settings → Engine policies) and
   approval-request cards.

Size: **L** (about 8–11 weeks for one developer working with an AI assistant).
