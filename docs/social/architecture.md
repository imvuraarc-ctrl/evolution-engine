# Social layer: architecture

Status: **hybrid (option C) approved by the owner on 2026-12-11**; nothing built yet. Companion documents: [vision.md](vision.md),
[privacy-and-safety.md](privacy-and-safety.md), [experience.md](experience.md), [roadmap.md](roadmap.md).

Throughout, **Fact** marks something sourced (link given) or true of the code today; **Recommendation** marks a
judgement for the owner to approve or change.

## 1. Where we start (Fact)

- Each engine is **local-only**: one Next.js app, one SQLite file (`.data/evolution-engine.sqlite`, Node's
  `node:sqlite`), one person, a local model (Ollama) or a cloud provider behind `server/ai/`.
- There are **no accounts** yet. Phase 4 ("Accounts & cloud data", `lib/navigation.ts`) is planned, not started.
- Every action goes through one permission system (`lib/domain/permissions.ts`): `autonomous`, `policy` (allowed
  within enforced limits) and `protected` (always needs the person's explicit confirmation), with
  `agentAllowed` per action and an authorization log. This is the foundation the social layer must reuse.

## 2. How engines and people connect

### The three options

| | A. Central hosted service | B. Federation (ActivityPub or AT Protocol) | C. Hybrid: local engine + one open "City" service, federation-ready |
| --- | --- | --- | --- |
| How it works | Everyone's social data lives on one service we run | Many independent servers exchange posts with each other | The engine stays on the person's machine; only what they explicitly publish goes to a hosted City service. The service is open source and self-hostable, and its objects are shaped so they can federate later |
| User ownership | Weak: we hold everything | Strong: each person or community picks a server | Strong for private data (never leaves the machine); public items are portable exports |
| Self-hosting | No | Yes, but heavy: a small Mastodon server is reported at roughly $6–20 a month and "quite high" requirements ([Cloudron forum](https://forum.cloudron.io/topic/8075/server-requirements-experience-for-a-small-group/13), [masto.host pricing](https://masto.host/pricing/)) | The engine is already self-hosted; a community can run its own City later |
| Moderation | One place, one rulebook: easiest | Hard: each server moderates; remote deletion can't be enforced, copies persist ([comparison](https://fediview-project.pages.dev/articles/activitypub-vs-atproto-understanding-protocols/)) | One place at first (easy), with a path to federation once the moderation tools exist |
| Matching (the City, Encounters) | Easy: all public data in one index | Hard: no shared index; each server sees only part of the city | Easy: the City service indexes published items only |
| Legal duties (§6 of privacy-and-safety) | We carry them all | Each operator carries their own | We carry them for our City; self-hosters carry their own |
| Work for one beginner developer | Lowest | Highest: two protocols to learn, signatures, inbox delivery, spam between servers | Low: one extra web service with a small API |

Protocol facts: ActivityPub is a W3C Recommendation since 23 January 2018
([announcement](https://dustycloud.org/blog/activitypub-is-a-w3c-recommendation/)). The AT Protocol gives easier
account portability but depends on relays and an AppView, which in practice Bluesky runs, and its DID registry is
a single point of failure today ([Wikipedia: AT Protocol](https://en.wikipedia.org/wiki/AT_Protocol),
[Hacker News discussion](https://news.ycombinator.com/item?id=45388021)). The two protocols do not interoperate
natively ([comparison](https://fediview-project.pages.dev/articles/activitypub-vs-atproto-understanding-protocols/)).

### Recommendation: C, the hybrid

1. **The engine stays local and remains the source of truth.** Agents, plans, objectives, keys, prompts and
   chats never leave the machine except through an explicit publish step (privacy-and-safety §2).
2. **One hosted City service** (open source, in this repository as a second app, e.g. `city/`) holds only what
   people chose to publish: Room content, uploads, caravans, Waystation posts, guestbook notes, Encounter
   handshakes. It is the matching index and the moderation point.
3. **The engine talks to the City through a small, versioned HTTPS API** ("publish this redacted item",
   "fetch my district", "answer this introduction"). Every call is an action in the existing permission
   system: publishing is `protected` (the person confirms the exact preview), reading the City is `policy`
   (rate-limited), and agents may never publish (`agentAllowed: false`).
4. **Federation-ready, not federated.** Published objects use ActivityStreams 2.0 shapes (Note, Article, Image,
   Audio, Video, Collection; caravans as a custom type), each with a stable URL. A later phase can add
   ActivityPub so communities can run their own City; nothing in the first release depends on it.
5. **Works without the City.** An engine that never signs in loses nothing it has today.

Tradeoffs to accept: at first we run (and pay for, and moderate) one service, so the City is "ours" until
federation lands; a self-hosted engine still needs our City to be seen. We gain a buildable first release,
one moderation point from day one (a non-negotiable), and matching that works.

## 3. Accounts and identity (builds on Phase 4)

- **Phase 4 as planned** adds sign-in, a hosted database and multiple workspaces. Recommendation: make the
  social identity the same account, with a separate public **handle** and **Room name**, never the email.
- **Sign-in:** email magic link or passkeys via a maintained library (a new dependency, so it needs owner
  approval). No passwords stored by us.
- **Engine ↔ account link:** the local engine holds a revocable device token for the City API (stored like other
  secrets, never printed, never sent to a model). Revoking it from the City cuts the engine off.
- **Verified craft (optional, later):** a person can link proof (a website, a repository) to their Room. This
  answers impersonation (privacy-and-safety §3) without real-name rules.
- **Age:** the account records a self-declared date of birth only to enforce the minimum age (privacy-and-safety
  §7); it is never shown.

## 4. Hosting, database and media (Recommendation, with costs)

- **City app:** Next.js (the stack the owner is learning) on one small managed host.
- **Database:** PostgreSQL (managed). SQLite stays for the local engine. Postgres adds full-text search and
  `pgvector` for matching (§6) without a second system.
- **Media:** S3-compatible object storage behind a CDN, with uploads going straight from the browser to storage
  through short-lived signed URLs, then scanned (privacy-and-safety §4) before they are public. Cloudflare R2 is
  a good fit: storage $0.015 per GB-month with **no egress fees**, 10 GB-month free
  ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)); a reported rise to $0.0185 from January 2027 is
  unconfirmed ([report](https://cryptobriefing.com/cloudflare-raises-r2-storage-prices-2027/)). Egress-free storage
  matters because music and video are read far more than written.
- **Media limits** (keep cost and abuse bounded): photos re-encoded and stripped of metadata (EXIF location!),
  audio up to ~10 minutes, video up to ~3 minutes and transcoded once to two sizes. Per-person storage quota.
- **Email:** a transactional email provider (self-run mail is unreliable, per
  [Mastodon's own docs](https://docs.joinmastodon.org/user/run-your-own/)).

### Cost estimate (Recommendation; rough, to be re-checked against live prices before any purchase)

| Scale | People | Media stored | Monthly estimate | Main drivers |
| --- | --- | --- | --- | --- |
| Pilot | ≤ 100 | ≤ 50 GB | **$25–60** | Small app host, managed Postgres starter, R2 ~$1, email free tier |
| Small | ~1,000 | ~500 GB | **$80–200** | Bigger Postgres, R2 ~$8, video transcoding, email |
| Medium | ~20,000 | ~10 TB | **$700–2,000** | Postgres with replicas, R2 ~$150, transcoding, moderation tooling, embeddings |

AI cost for matching is in §6. None of this is spent without owner approval (CLAUDE.md: paid services).

## 5. Data model sketch (City service, PostgreSQL)

All ids are UUIDs; every public object has `visibility` (`public` | `neighbours` | `private_draft`), `created_at`,
`removed_at` (soft removal for moderation and appeals) and an `ap_id` (its future ActivityStreams URL).

| Entity | Key fields | Notes |
| --- | --- | --- |
| **Account** | id, handle, email (private), birth_date (private), status (`active` \| `suspended`), created_at | Phase 4 |
| **Room** | id, account_id, name, story (text), song_upload_id?, material, light_mood, meridian_colour, modules (ordered list from a fixed set), district_id? | Customisation only through tokens and the module list (experience §3) |
| **Upload** (Post) | id, room_id, kind (`diary` \| `album` \| `photo` \| `audio` \| `video` \| `project`), title, body, media (list of storage keys + derived sizes), district_id, scan_status, visibility | "Post" and "Upload" are one table |
| **District** | id, name, slug, parent_id?, description, centroid (vector) | A craft or industry; curated list first, AI suggests new ones for review |
| **DistrictPlacement** | upload_id, district_id, score, reason (text), placed_by (`ai` \| `person`) | The person can always move their item |
| **Frequency** | account_id, enabled, objective_summaries (list of short texts the person approved), vector, updated_at | Opt-in; deleting it deletes the vector |
| **Caravan** | id, room_id, title, outcome, team (agents: name, role, instruction template), plan (steps), permissions_needed (list of action ids), redaction_report, version, parent_caravan_id? | Content is the redacted, previewed export (privacy-and-safety §2) |
| **Lineage** | caravan_id, ancestor_id, change_note, districts_reached (count), imports (count) | Each republish records its parent; "how far it travelled" = districts and imports |
| **CaravanImport** | caravan_id, account_id, imported_at, outcome_reported? | Private to the importer; feeds the impact count only as an aggregate |
| **Waystation** | id, name, district_id?, description, rules (text), visibility (`open` \| `request`) | Groups and communities |
| **WaystationMember** | waystation_id, account_id, role (`member` \| `steward`) | Stewards moderate locally |
| **WaystationPost** | id, waystation_id, author_id, body, caravan_id? | Where caravans are exchanged and discussed |
| **Encounter** | id, account_a, account_b, summary_a, summary_b (anonymous), reason, state (`proposed` \| `a_yes` \| `b_yes` \| `introduced` \| `declined` \| `expired`), expires_at | No identity is revealed before both say yes |
| **Introduction** | encounter_id, opened_at, thread_id | Exists only after both opt in |
| **Thread / Message** | thread_id, participants; message: author_id, body, created_at | Messaging only between introduced people, neighbours who both agreed, or Waystation members |
| **JointRoom** | id, encounter_id, objective, state; **JointStep**: proposed_by_engine, approved_by_a, approved_by_b, result | Every step needs both approvals |
| **GuestbookNote** | id, room_id, author_id, body, state (`shown` \| `hidden_by_owner`) | "Notes on the door"; the owner can hide any note |
| **Visit** | room_id, visitor_id?, day | Counted privately for the owner ("12 visitors this week"), never shown publicly |
| **Neighbour** | account_id, neighbour_id, reason, accepted (bool) | AI-proposed, owner-accepted |
| **Block** | blocker_id, blocked_id, created_at | Total and silent: the blocked person stops seeing and reaching the blocker everywhere |
| **Report** | id, reporter_id, target_type, target_id, reason (category), note, state (`open` \| `actioned` \| `dismissed` \| `appealed`), decided_by, decided_at | Plus **Appeal** and **ModerationAction** (who, what, why, when) for an audit trail |

No public like counts and no follower counts exist anywhere in the model. Impact is computed from `Lineage` and
`CaravanImport` aggregates.

## 6. AI matching: districts, frequencies, Encounters

Principle (Recommendation): **embeddings for finding, small models for explaining, people for deciding.**

1. **Districts.** Each upload's text (title, body, captions, caravan summary; never raw media) is embedded and
   compared with each District's centroid. The best match is proposed with a short reason ("placed in
   Ceramics because it mentions glazing and kiln schedules"); the person confirms or moves it. Low-confidence
   items go to a "Crossroads" district instead of being forced.
2. **Frequency (opt-in).** The person picks which objectives to share; the engine writes a short summary of each
   **locally** (the person edits and approves the text), and only the approved summaries go to the City to be
   embedded. Ranking = similarity to those summaries, plus "one or two steps ahead": items whose author's
   objectives are similar but further along (more completed tasks, published outcome). **Never popularity**:
   no likes, followers or views enter the ranking.
3. **Encounters.** Periodically the City pairs people whose Frequency vectors are close and whose engines both
   allow Encounters. Each side sees only the other's approved anonymous summary and the reason, then says yes or
   no. Limits: a few proposals a week per person, never repeated after a "no".
4. **Local vs cloud.** Summaries are written by the person's own engine (local model by default), so private
   context never leaves the machine. The City runs one small, open embedding model on its own server (no
   per-call fees, no third party seeing the data). A cloud model is optional, never required.
5. **Cost.** Embedding short texts on a CPU is cheap: on the order of milliseconds per item; at medium scale
   (~20,000 people) a single modest server handles it. No paid AI calls are needed for matching.
6. **Explainability (non-negotiable).** Every recommendation, placement and Encounter carries a plain-language
   **"Why am I seeing this?"**: which of *your* approved summaries it matched, which district, and that
   popularity played no part. People can turn the Frequency off and see the City unranked (by district and time).

## 7. Open questions for the owner

- Approve the hybrid (C) and a single hosted City first?
- The new dependencies this implies (sign-in library, Postgres client, storage SDK, embedding model): each is
  approved separately when its phase starts.
- Where the City code lives: the same repository (recommended, simpler for one developer) or a second one.
