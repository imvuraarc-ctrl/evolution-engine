# Phase 5 plan: accounts, browser sign-up and a first Room

Status: **approved by the owner on 2026-12-26** for steps 1 to 5, with the new dependencies and migration v7. Steps 1 to 5
are **built and tested** in [`city/`](../../city/README.md) and the engine's Settings; nothing is online and nothing has been
bought. Step 6 (hosting) needs its own yes. **Fact** = sourced or true of the code today. Not legal advice.

**Decided 2026-12-26:** the date of birth is checked, then dropped; text only for the test; a free web address for now, his
own later (see §8). Preview with sample data: `/design-preview/join`.

**What changed while building:**

- No email package was needed: one request to the email service does it, so only three packages were added.
- The link in the email carries the code after a `#`, which browsers never send to a server or a log.
- A refused age or place ends the invitation, so nobody can try again with another birthday.
- A list of Rooms was added, so testers can find each other: by name, never by popularity.
- A deleted account's handle rests for 90 days, so nobody can pose as that person.
- `npm run city:try` runs the City on the owner's own computer with PGlite (approved 2026-12-26, development only).
- **Linking (step 5):** the engine sends only the one-time code and the name the owner gives it, after a protected yes. The
  link's token identifies the engine and can do nothing else. The City cuts it off at once; the engine notices at its next
  "Check the link", because it never contacts the City by itself.
- **Backups:** the engine now makes a checked copy in `.data/backups` before any change to its database's structure, and
  refuses to change anything if the copy fails.

## 1. What Phase 5 delivers

A person with nothing installed can open a web page, join with an email address, and have a Room with a story and
written posts. A person who runs the engine can link it to the same account. Everything they share is listed in one
place, and can be taken back.

**It is a private test, not the public launch.** The launch gates in [roadmap.md](roadmap.md) still stand, so Phase 5
runs by invitation only. The public release is Phase 6.

| In Phase 5 | Waits for Phase 6 or later |
| --- | --- |
| Invitations, sign-up, sign-in, passkeys | Open sign-up |
| A Room: name, story, written posts, notes on the door | Photos, music and video (they need scanning first) |
| Hide, report and block, with a review list for the owner | The full safety system (appeals, media matching, legal request forms) |
| "What you share", download everything, delete the account | The City, districts and the aerial view |
| Linking an engine | "Take this route" and publishing from the engine |

Leaving media out is deliberate. Uploaded images carry the heaviest legal and safety duties
([privacy-and-safety.md](privacy-and-safety.md) §6), and a written test proves accounts, privacy and Rooms first.

## 2. How joining works

1. **Invitation.** A single-use link from the owner.
2. **Two questions:** date of birth and state. Under 18 or outside the US: no account, and the answers are not kept.
3. **Email.** A link plus a 6-digit code, both good for 10 minutes and one use. Opening the link shows a Confirm
   button, so an email scanner that opens links can't use it up.
4. **Passkey, optional.** Fingerprint, face or device PIN replaces the email step next time.
5. **Handle and Room name**, with a card showing exactly what others will see.
6. **The Room.**

No password is ever created or stored.

**One change from the approved architecture (Recommendation).** [architecture.md](architecture.md) §3 stores the date of
birth. This plan stores only "18 or older, confirmed on this date" and drops the birth date and state, because data we
don't hold can't leak. The lawyer should confirm that this is enough proof.

## 3. How it is built

- **Two apps, one repository.** The engine stays as it is. The City is a second Next.js app in `city/`, with its own
  settings, database and tests. The engine never gets the City's keys, and the City never gets the engine's database.
- **Same look.** The City uses the same design tokens and shared components. How the two apps share that code is proved
  in step 1 below, before anything depends on it.
- **Database:** PostgreSQL for the City. The engine keeps SQLite.
- **Sign-in library (new dependency):** Better Auth with its separate passkey package. **Fact:** serious holes were
  fixed in it this autumn: a sign-in takeover (fixed in 1.7.7) and weak passkey checks (fixed in 1.7.16). The latest
  release, 1.7.31, had no known advisory on 2026-12-18. Writing our own sign-in would be riskier. The condition for using
  it: exact pinned versions, a security check on every build, and updates applied within days.
- **Other new dependencies:** a PostgreSQL client and an email sender.

### What the City stores

| Table | Holds | Seen by |
| --- | --- | --- |
| Account | Email, handle, 18+ confirmation date, status | Email: only the person and the owner's admin tools |
| Session, Passkey, Sign-in code | What sign-in needs; codes stored scrambled (hashed) | Nobody |
| Invitation | Who invited, used or not | The owner |
| Room, Post, Note | Only what the person published | Invited testers |
| Block, Report, Moderation action | Safety records: who, what, why, when | The owner |
| Linked engine | A name, last seen, a scrambled token | The person |

### Linking an engine

The City shows a one-time code. The person types it into their own engine, which asks for a protected yes. The City then
gives the engine a token the person can cancel from either side. In Phase 5 a link only proves that the engine belongs
to the account: **nothing is published through it.** The engine needs one small database change (migration v7) to hold
the token, made after a verified backup and a separate yes.

### Protections from the first day

- Every page and action checks on the server who is asking. Tests try to read and change another person's Room.
- Limits on sign-in attempts, emails, posts and notes, per account and per network address.
- Text is shown as text only, never as code. Links in posts are not clickable during the test.
- Search engines are told not to index anything, and every Room needs a sign-in.
- Backups are restored once, for real, before the first tester joins.
- Private data, email addresses and codes never go into logs.

## 4. Hosting and cost

**Recommendation: Render for the app and database.** It charges a fixed price per service, so the bill is easy to
predict under a $60 cap. Prices were read on 2026-12-26 and must be checked again before any purchase.

| Monthly | Building and first test (up to 10 people) | Larger test (up to 100 people) |
| --- | --- | --- |
| App server | $7 (512 MB) | $25 (2 GB) |
| PostgreSQL | $6 (256 MB) | $19 (1 GB) |
| Extra database space | $0 | $3 (10 GB at $0.30) |
| Nightly clean-up job | $1 | $1 |
| Email (Resend) | $0 | $0 |
| Media storage | $0 (no media in Phase 5) | $0 |
| **Total** | **$14** | **$48** |

- **The limit to watch:** free email allows 3,000 messages a month but only 100 a day. The next plan is $20, which would
  take the larger test to $68, **over the $60 cap**. Passkeys keep email low, and the app stops sending at the daily limit
  with a clear message rather than upgrading by itself.
- **Traffic:** 5 GB a month is included, then $0.15 per GB. Text Rooms use little.
- **Backups:** the database can be rolled back to any moment in the last 3 days on this plan.
- **Later, Phase 6 media:** Cloudflare R2 rises from $0.015 to $0.0185 per GB-month in 2027. 50 GB would cost under $1.
- **A web address** is extra unless the owner already has a domain to use. A subdomain of one he owns costs nothing more.
- **Cheaper, not recommended now:** Fly.io with Neon can cost less, but both bill by use, which is harder to keep under a cap.

## 5. Build order

Each step ends with its tests passing and a short report. Steps 1 to 5 run on the developer's machine and cost nothing.

| Step | What | Done when |
| --- | --- | --- |
| 1 | The empty City app with the shared look | Both apps build and test separately; the engine is unchanged |
| 2 | Database, invitations, sign-up and sign-in | A new person joins from a phone-sized browser; expired, reused and guessed codes all fail |
| 3 | Room, posts, notes, hide, report, block | One account cannot read a blocked Room or change another person's |
| 4 | What you share, download, delete | After deletion, a search of the database finds nothing left but required records |
| 5 | Linking an engine (needs migration v7) | Cancelling from either side cuts it off at once |
| 6 | **Owner approves the purchase.** Put it online, restore a backup, security review | The owner joins from his own phone |
| 7 | Invite up to 10 adults he knows | Two weeks with no serious problem, then the owner decides about Phase 6 |

## 6. Before anyone else joins (step 7)

- **A lawyer answers four questions:** Does an invitation-only, text-only test need terms, a privacy notice or a copyright
  agent first? Is "18+ confirmed" enough without keeping the birth date? What must we keep after an account is deleted?
  Which state laws apply to a small adults-only service?
- **Fact:** Virginia's law requiring platforms to work out users' ages (SB 854) was blocked by a federal court on
  2026-02-27, and the state is appealing. The law could change before launch.
- **A real legal entity** is named in the terms and the privacy notice.
- **Phase 4 is finished:** the engine gives useful replies with the chosen model.

## 7. Risks

| Risk | Answer |
| --- | --- |
| A hole in the sign-in library | Pinned versions, checks on every build, fast updates, and all sessions can be ended at once |
| A tester posts something harmful | Invited adults only, text only, report and block from the start, the owner can hide or suspend |
| The bill grows | Fixed-price services, no automatic upgrades, traffic reviewed weekly |
| Losing the database | 3-day rollback, and one tested restore before testers join |
| The test drags on | Step 7 has an end date and a decision |

## 8. Still open

1. **The web address.** Passkeys only work on the address they were made on. A free address is fine for trying it out, but
   the real one should be settled **before testers join (step 7)**, or everyone adds their passkey again.
2. **Hosting (step 6)** needs its own yes.
3. **At step 6, check on the real host:** how many proxies stand in front (`CITY_PROXY_HOPS`), or the limits per visitor
   would count the wrong address; and that the nightly clean-up runs.
4. **For the lawyer, added:** a suspended person can't download or delete their account by themselves yet. Until there is an
   appeal route (Phase 6), the owner does it by hand on request.
5. **Imvura is not a registered company yet** (owner, 2026-12-26). The terms and the privacy notice need a legal owner before
   testers join (step 7). Ask the lawyer whether to register first or use the owner's own legal name.

## Sources (read 2026-12-26)

- Hosting: [Render pricing](https://render.com/pricing), [host comparison](https://gregale.dev/articles/render-vs-railway-vs-flyio), [Neon pricing summary](https://www.usagepricing.com/blueprint/neon)
- Email: [Resend plans](https://resend.com/docs/knowledge-base/what-is-resend-pricing), [free-tier limits](https://www.usagepricing.com/blueprint/resend)
- Storage: [Cloudflare R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- Sign-in library: [passkey advisory](https://github.com/better-auth/better-auth/security/advisories/GHSA-gv75-j3v8-3crm), [sign-in takeover, as described in a project that patched it](https://github.com/snolab/lianki/pull/315), [release and advisory tracker](https://cve.now/packages/npm/better-auth)
- Virginia: [NetChoice v. Jones](https://en.wikipedia.org/wiki/NetChoice_v._Jones), [DLA Piper](https://privacymatters.dlapiper.com/2026/03/virginias-social-media-time%E2%80%91limit-law-for-minors-blocked-key-takeaways/), [status table, October 2026](https://www.ageonce.com/blog/us-state-age-verification-laws-2026)
