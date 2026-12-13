# Evo Engine (formerly Evolution Engine) — Marketing and growth strategy
## Phase 1: Product investigation and preliminary assessment

Prepared December 12, 2026, from the repository at `C:\dev\evolution-engine` (README, `docs/social/*`,
`docs/phase-3-checklist.md`) and a first pass of web research. Phase 2 (full market and competitive
intelligence) comes next.

Labels follow the house convention in `docs/social/architecture.md`:
**Fact** = true of the code or docs today, or sourced (see Sources). **Hypothesis** = a judgement to test.
**Recommendation** = a call for the owner to approve or change. `[VERIFY: …]` and `[NEEDED: …]` mark open gaps.

---

## 1. What exists today (Fact)

**Evolution Engine is not yet a social network.** It is a single-user AI workspace that runs on one
computer.

| Area | Status |
| --- | --- |
| Projects, objectives, activity log (local SQLite) | Built (Phases 0–1) |
| Evolution Lab: chat with workspace context, plan proposals you approve | Built (Phase 2) |
| Agent workforce: configurable agents, task queue, supervised coordination | Built and tested (Phase 3, closed Dec 11, 2026; 203 unit and 58 end-to-end tests) |
| Agents' powers | Text only. No tools, no web access, no code execution, no external actions |
| Home feed and the proactive engine (three tiers, Undo, "Why am I seeing this?") | In progress (Phase 4, preview approved Dec 12, 2026) |
| Accounts, sign-in, hosted City service | Not started (Phase 5) |
| Rooms and the City: the first social release | Not started (Phase 6) |
| Caravans and Waystations (workflow trading with lineage) | Not started (Phase 8, after sandboxed execution) |
| Frequency and Encounters | Not started (Phase 9) |

**Requirements to use it today:** Windows setup in PowerShell, Node.js 22.13+, Ollama with `qwen2.5:3b`
(cloud models optional and paid). The app binds to `127.0.0.1`, so only the owner's own machine can reach it.

**Launch gates the owner already set for the social layer:** a lawyer's review, US only, 18+, a full
day-one safety stack (reporting, blocking, appeals, media scanning and hash matching, DMCA agent, TAKE IT
DOWN 48-hour flow, NCMEC reporting), and a $60-a-month pilot hosting cap.

**Timeline implied by the roadmap (estimate):** Phases 4, 5 and 6 are each sized "L" (6–10 weeks for one
developer with an AI assistant). That puts the first public City at roughly **18–30 weeks from now, about
mid-April to early July 2027**, before lawyer review and any slippage. Marketing should be planned against
that date, not against today.

---

## 2. What is genuinely valuable (and what is not)

The prompt says not to manufacture advantages. Sorted honestly:

### Real and distinctive, once built

1. **Caravans with lineage.** A finished agent workflow published with private data stripped, importable
   into a supervised first run, carrying its origin, every improvement and how far it travelled. Reputation
   is impact ("helped 240 people in 6 industries"), not likes. Workflow template libraries exist (n8n's is
   the strongest, with creator verification and paid templates), and agent-skill ecosystems are huge, but
   none combine provenance, redaction review and a supervised import. This is the product's most original
   idea. **It ships in Phase 8, not in the first social release.**
2. **Privacy by architecture, not by policy.** The engine and everything in it stay on the person's machine.
   Only what they publish, after previewing exactly what leaves, reaches the City. This can be demonstrated,
   not just promised, which matters in a category where the best-known agent network leaked users' data
   (see §4).
3. **An engine that speaks first about your own work**, with reasons and Undo, instead of a chat box that
   waits. Real and live soon (Phase 4).
4. **Encounters:** engines compare anonymous objective summaries first; people are introduced only if both
   say yes. No cold DMs. Distinctive, but it needs a dense City to work (Phase 9).

### Real but not differentiating on its own

- **No public likes or follower counts, ranking by relevance not popularity.** Good values, but a crowded
  claim: several 2025–26 apps (Maven, Neptune, True Connect, others) lead with the same promise. It
  supports the brand; it cannot be the brand.
- **The aerial City and Console 2050 design.** Memorable, screenshot-friendly and a real brand asset, but
  design alone does not retain users.

### Not an advantage (yet)

- **"AI places your post in a district."** Useful plumbing; no one joins a network for categorisation.
- **"Social network for AI agents."** Since Moltbook, that phrase signals hype, bots and security
  incidents. Evolution Engine is human-first with engines in service, and should never be described the
  other way round.

---

## 3. Weaknesses and hard truths

**1. The audience the vision describes cannot install the product the code requires.** The vision speaks
to everyone: diaries, music, photo albums, finished projects across every craft. The product today needs
PowerShell, Node.js and a local model. Those are developers and technical power users. Unless people can
join the City from a browser without installing an engine, the social network's ceiling is the size of
the local-AI hobbyist market. **This is the single most important question for the whole strategy.**
[NEEDED: owner decision; see Question 1.]

**2. The first social release has the weakest differentiation.** Rooms + City without caravans is a calm,
customisable profile-and-feed network with AI districts: closer to the SpaceHey wave than to anything new.
The unique value (caravans) arrives two phases later. The owner put caravans after sandboxing for a sound
safety reason. *Challenge for the owner (Question 3):* today's agents have no tools and produce text only,
so a "text-only caravan" (agent roles, instructions and a plan, no execution beyond what agents can already
do) may be safe to ship with Rooms and the City, and give the launch its hook.

**3. Cold start.** The City's value depends on density inside each district. A sparse City with gold
windows in three districts reads as empty. Launch must be concentrated in one or two districts, not
spread across "every craft".

**4. First impressions depend on a 3B local model.** The engine's proactive cards are the product's
signature moment. A small CPU-bound model may produce generic suggestions slowly. [VERIFY: run the Phase 4
engine on qwen2.5:3b for a week and grade its suggestions before using them in any demo or video.]

**5. Two products in one sentence.** "AI agent workspace" and "social network" pull messaging in
different directions. One must lead at each stage (see §5).

**6. Language that will read as surveillance.** The owner's own vision says the engine studies "your
workflow habits and fears". Internally that describes care. In public, "an AI that studies your fears"
will be heard as invasive. Public copy should lead with *on your machine, yours to switch off*, and drop
"fears" entirely.

**7. Capacity.** One developer, a $60 hosting cap, a lawyer's review, and a moderation duty that starts on
day one. Every marketing plan must fit around the build, not compete with it.

**8. The name.** "Evolution Engine" is descriptive and likely shared by other products. [VERIFY:
trademark and domain search before any public brand work.]

---

## 4. First look at the landscape (Phase 2 will go deep)

| Category | Who | What it means for Evolution Engine |
| --- | --- | --- |
| Local personal agents | **OpenClaw**: open-source, self-hosted, viral in early 2026 | Proves real demand for private, local, proactive AI among technical users. Also shows the risk: secondary sources report security problems in its skill ecosystem. These are Evolution Engine's natural first users, and its permission system is a credible contrast. |
| Agent social networks | **Moltbook** (acquired by Meta, March 2026) and dozens of February 2026 clones | The category is crowded and carries baggage: Wiz reported exposed emails and API keys on Moltbook, and one researcher said he registered a million fake agents with a script. Stay out of this frame. |
| Workflow libraries and marketplaces | **n8n** template library (verified creators, paid templates), Zapier/Make template marketplaces | Closest analogue to caravans. Independent marketplaces struggle; the official, community-tied library wins. Caravans should feel native to the engine, not like a store. |
| Calm and nostalgic social | **SpaceHey** (2M+ users by March 2026), interest-first apps | Shows a sustained appetite for customisable homes and chronological, count-free feeds, built largely by word of mouth on a tiny budget. Cultural inspiration, not a direct competitor. |
| Professional networks | **LinkedIn** | The incumbent for "be seen for your work". Its weakness (performative posting, follower-count status) is the opening the City's "steps ahead of you" lane addresses. [Phase 2: research current LinkedIn sentiment and usage.] |

---

## 5. Preliminary positioning directions (to be developed in Phase 3)

These are hypotheses, not final copy.

**A. "Private AI that works for you."** Lead with the engine: local, proactive, supervised, with an Undo
on everything. Social is the second act. *Fits what exists now and the people who can install it.*

**B. "Workflows that travel."** Lead with caravans and lineage: methods passed between people and improved
along the way, credited by impact. *The sharpest, most ownable idea; needs caravans live.*

**C. "Be seen by the people doing the same work."** Lead with the City and Encounters: a calm, count-free
place where your work finds the people one or two steps ahead of you. *The long-term mass identity; needs
density and browser sign-up.*

**Preliminary recommendation: sequence them, A → B → C.** The insight is that the install barrier, which
looks like a weakness, selects the ideal seed population: people who run local AI are exactly the people
who build workflows worth publishing. Recruit them with A, give them caravans to trade (B), and their
published work becomes the dense first districts that make the City (C) worth joining for everyone else.

---

## 6. What marketing can honestly start now

Recommendation (detailed in Phases 4 and 7):

- **Build in public.** The repository's own docs are strong material: the permission tiers, the "no
  vanity metrics" rule, the decision to delay caravans for safety. Decisions like these are stories.
- **A City waitlist with a founding-member promise** that is true: founding Rooms, first districts, a say
  in district names. No fabricated scarcity or counts.
- **Secure the name and handles** after the trademark check.
- **Not yet:** paid acquisition, influencer outreach or press. There is nothing a stranger can try, and a
  launch with nothing to try spends attention that cannot be bought back.

---

## 7. Open questions for the owner

See the conversation for the short version. Answers shape every later phase.

1. ~~Browser sign-up?~~ Answered: yes, top priority (§8).
2. ~~Business model?~~ Answered: open core, built to make money (§8).
3. Would you consider text-only caravans in the first social release? (Now part of the central-point
   recommendation, §8.)
4. Who are the first 100 people, and which community do they come from?
5. ~~Marketing budget?~~ Answered: $100 a week once the product is ready (§8). Still open: hours a week.
6. Is "Evolution Engine" the final public name, and do you own a domain for it?
7. ~~Public face?~~ Answered: no; mysterious origins (§8).
8. Mac, Linux and mobile: when, if ever?
9. New: what a browser-only person's carpet is (§8, three options).
10. New: is "posts you can use" the central point (§8)?

---

## 8. Owner answers (December 12, 2026) and what they change

**Q1. Browser sign-up: yes, a top priority.** The owner's image: each person rides their own **magic
carpet** (their goals, workflows, projects and AI agents, owned by them). The City and caravans are places
they stop to share what they choose.

- *Roadmap impact (Fact from the docs):* the approved architecture assumes City members run a local engine.
  Browser sign-up needs a City account that works with no engine installed. Accounts are already Phase 5,
  so this is a scope change to Phase 5, not a new phase.
- *Open decision:* what a browser-only person's carpet is. Three options:
  1. **Room only.** They can post, visit and be found; the AI carpet comes when they install the engine.
     Cheapest; keeps the privacy promise; breaks "everyone owns a carpet".
  2. **Hosted carpet.** We run their engine in the cloud. Easiest for people; costs scale with AI usage
     (beyond the $60 pilot cap); private data then lives on our servers, so the promise changes from
     "never leaves your machine" to "encrypted, exportable, yours".
  3. **In-browser carpet.** A small model runs inside the browser and data stays on the device.
     [VERIFY: performance on ordinary laptops and phones before committing.] Keeps the privacy promise;
     weaker AI; data lost if the browser storage is cleared.
- *Recommendation:* 1 at launch, 3 as the free carpet once tested, 2 as the paid carpet (below).

**Q2. Business model: open core.** Some parts open source; the goal is to make money.

- *Recommendation (to develop in Phase 3):* free and open source: the local engine and a City account.
  Paid: the hosted carpet (always on, every device, stronger models), larger media storage, and later a
  creator share on paid caravans (n8n already lets verified creators sell templates). No ads, and never
  selling personal data: ads would contradict the count-free, relevance-not-popularity promise.

**New idea: the shareable "workflow ID".** The engine's picture of a person (habits, strengths,
weaknesses, achievements, struggles, a personal "elixir" for wellbeing) can be shared with someone who is
strong where they struggle.

- *Keep:* matching on complementary strengths is a genuinely new kind of introduction and fits Encounters.
- *Change 1, the match:* research on attraction strongly favours similarity, and finds little support for
  "opposites attract". Match on **the same goal or craft** (similarity, for rapport) **plus complementary
  strengths** (difference, for value), and make it **two-way**: each person strong where the other
  struggles.
- *Change 2, the data:* struggles and mental or physical wellbeing are consumer health data under
  Washington's My Health My Data Act, which reaches apps outside HIPAA and inferences drawn from non-health
  data. Other states have similar laws. [LEGAL REVIEW: already a launch gate; add this feature to it.]
  Design rule: the ID is built on the person's own device; they see and edit every line; health and
  wellbeing never leave the device and are never used for City matching; only plain-language strengths and
  "working on" lines the person approves go to the City (the same model as Frequency summaries,
  architecture §6). Struggles are never shown to the other side before both say yes.
- *Change 3, the language:* drop "highest objective state of efficiency" and "elixir" from public copy.
  They promise health outcomes and frame people as machines to optimise. Proposed product name: the
  **Pattern**: the design woven into your carpet. "Someone strong where you struggle, and you return the
  favour."
- *Metaphor note:* the flying carpet is centuries older than any film (*One Thousand and One Nights*;
  legends of King Solomon's carpet [VERIFY sources]). Use the folklore, never a studio's character names,
  designs, songs or the name "Aladdin" in the product.

**Name (December 12, 2026):** the platform is now called **Evo Engine**.

**Q7, clarified:** the owner will not be the public face. **Imvura is the parent company that owns the
platform and is named publicly.** That settles the trust point below: a real, named company stands behind
it. The notes below about telling the story without a founder still apply.

**Q7. Public face: no.** The owner wants the platform's origins to feel mysterious.

- *Recommendation:* tell the origin as the platform's own story (a manifesto, the carpet, the City), signed
  by a studio name, not a person. Mystery is allowed; deception is not: no invented founders, staff,
  backstories or "leaks". Trust has to come from elsewhere, because the product asks people for personal
  data: open-source code, a published privacy architecture, and a real legal entity named in the terms and
  privacy policy (privacy law expects people to be able to reach the business). [LEGAL REVIEW: how
  anonymous the operator can be in the terms.]

**Q5. Budget: $100 a week (about $5,200 a year), starting once the product is ready.** Phase 7 plans
against this. Work that costs nothing (waitlist, building in public, the manifesto) can start before that.

**The central point (owner direction):** do one thing extremely well that no other social product offers,
so it feels like a new category, with everything else as a seamless, organic ecosystem around it. Not many
mediocre features. Instagram won with less than Tumblr.

- *Challenge:* "once the product is finished and complete with all the features" contradicts this. On the
  current roadmap, "all the features" (Encounters, the Pattern, joint rooms) is years away. Launch when the
  central point is excellent, not when the list is complete.
- *Recommendation for the central point (to test in Phases 2 and 3): **posts you can use.*** Every other
  network shares the result: the photo, the finished thing. On Evolution Engine, a post can carry the
  method. When you share finished work, your carpet attaches how you did it, privately reviewed by you. Anyone
  can tap **"Take this route"** and their own carpet adapts that method to their own goal. Instead of likes,
  you see where your method travelled. That is the caravan idea, made the heart of the feed rather than a
  separate Phase 8 feature.
- *The magic-moment test:* a stranger arrives from a link in a browser, sees a post, taps "Take this
  route", and within about a minute has a plan adapted to their own goal on their own carpet. Nothing else
  ships to the public until that moment is great.
- *How the rest becomes the ecosystem:* the carpet is where routes land; Rooms show the routes you've made
  and taken; the City is where you find them; the Pattern (later) points you to routes from people strong
  where you struggle; Encounters introduce you to the person behind a route.
- *Roadmap impact:* text-only routes (steps, agent roles, instructions; nothing executes beyond what
  agents can already do) move into the first public release. Executable routes stay behind sandboxing.

---

## Sources

- Repository docs (Fact): `README.md`, `docs/social/vision.md`, `roadmap.md`, `architecture.md`,
  `experience.md`, `feed.md`, `docs/phase-3-checklist.md`.
- Meta's acquisition of Moltbook: AP via NY1, March 10, 2026 —
  https://ny1.com/nyc/all-boroughs/ap-top-news/2026/03/10/meta-to-acquire-moltbook-the-social-network-for-ai-agents
- Moltbook's exposed data and fake-agent claim: Decrypt —
  https://decrypt.co/360594/meta-acquires-moltbook-viral-social-network-ai-agents
- February 2026 wave of agent social networks: Product Hunt launch pages (e.g. MoltX, Bot Street, AgentQ).
- OpenClaw as a local, self-hosted personal agent: DigitalOcean —
  https://www.digitalocean.com/resources/article/what-is-openclaw ; Decrypt — https://decrypt.co/356730
- OpenClaw skill-ecosystem vulnerability figure (Cisco survey, reported secondhand; [VERIFY against
  Cisco's original]): https://www.getpanto.ai/blog/?p=4270
- n8n creator verification and paid templates: https://docs.n8n.io/contribute/create-templates
- Independent workflow marketplaces struggling: n8n community forum —
  https://community.n8n.io/t/where-can-i-sell-my-n8n-workflow-i-am-looking-for-marketplaces-not-the-creator-hub/212963
- SpaceHey users (2M+, March 2026): https://en.wikipedia.org/wiki/SpaceHey
- Interest-first and count-free social apps: TechCrunch —
  https://techcrunch.com/2025/10/16/a-new-wave-of-social-media-apps-provide-hope-in-a-doomscrolling-world ;
  Maven (App Store); True Connect (Product Hunt); Neptune (TechCrunch, April 2025).
- Washington My Health My Data Act: Washington Attorney General — https://www.atg.wa.gov/data-privacy ;
  Faegre Drinker on inferences — https://www.faegredrinker.com/en/insights/publications/2024/2/so-whats-consumer-health-data-anyway ;
  Holland & Knight on overlapping state laws (August 2026) —
  https://www.hklaw.com/en/insights/publications/2026/08/the-pixel-problem-advertising-triggers-health-data-obligations
- Similarity and attraction: Montoya, Horton and Kirchner (2008), meta-analysis of 313 studies —
  https://typeset.io/pdf/is-actual-similarity-necessary-for-attraction-a-meta-1ws2438nl3.pdf ;
  The Conversation — https://theconversation.com/no-opposites-do-not-attract-88839
