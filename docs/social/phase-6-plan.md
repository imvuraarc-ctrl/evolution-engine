# Phase 6 plan: the City, made by the people in it

Status: **direction approved by the owner, 2026-12-27.** Built so far: the step 1 preview, `/design-preview/build` (sample people),
awaiting his review. Everything else is not built. **Fact** = sourced or true of the code today. **Recommendation** =
a call for the owner to approve or change. Not legal advice, and not reviewed by a lawyer.

**Owner direction (2026-12-27):** study what makes The Sims and Minecraft so popular and "addicting", and bring those
elements into how people interact, in a way that makes sense for a social app. Game names stay in `docs/`, never in the
product (a unit test checks).

## 1. What the games do

| What the evidence says | How strong it is |
| --- | --- |
| Feeling free to choose, feeling capable, and feeling connected each predicted enjoyment and wanting to play again [1] | Peer-reviewed, four studies, self-reported, 2006; one author ran a games-research company |
| Will Wright, who made The Sims, wanted the largest possible space of outcomes, and tools that put players in the designer's seat. Players shared stories and families they had made [2] | The designer's own account |
| The current Sims team calls it a game of interpretation: players supply the story, and care about their little people [3] | The designers' own account |
| Minecraft players in one large sample cared most about community and design, least about story and difficulty [4] | 9,722 players, self-selected, mostly young men, 2017 |
| Playing with friends kept Minecraft players going most, then progress and their own projects. A new project idea was one reason they came back [5] | 15 people, six group interviews |
| Players linked shared goals and building the same thing to feeling close. Changes made without agreement did the opposite [6] | 111 adults, a thesis; shows a link, not a cause; mostly people who already knew each other |
| People valued things more once they had built and finished them themselves [7] | Peer-reviewed experiments |

**In one line (Recommendation):** both games hand you good pieces and a place of your own, let you decide what to make, and
let other people see it.

## 2. "Addicting": what we take and what we leave

Loved and addictive are different things, and the project already chose (feed.md §D): no endless feed, no streaks, no guilt.
The evidence supports that choice:

- People whose basic needs were less met reported slightly more problem gaming six months later, and the reverse. The effect
  was small and doesn't prove a cause [8].
- Across 128 experiments, rewards promised for doing an activity made people less likely to do it freely afterwards [9]. The
  picture is mixed: another review found game elements in classrooms raised inner motivation a little [10].
- In March 2026 a Los Angeles jury found Instagram and YouTube were designed to hook users, endless scrolling included [11].
  That case was about a young user, and we are 18+, but it is a warning about those designs.

| We take | We leave out, for good |
| --- | --- |
| Building a place that is yours | Streaks, daily quests, and rewards for showing up |
| Good pieces that combine in many ways | Points, levels, ranks and leaderboards |
| Projects you choose, with a real finish | Loot, surprise rewards, countdowns and limited-time items |
| Seeing what others made, and making your own version | Pieces you must buy, or unlock by posting more |
| Making something together | A Room that decays, or "misses you" |
| An easy place to stop | Endless scrolling and nagging messages |

**The goal: a place people love coming back to and find easy to leave.** Interviewed players who finished a project often
stopped, and came back later with a new idea [5]. That is success, not a problem.

## 3. How it works in the app

### 3a. Build your place (from The Sims)
- **Build mode** for your Room: arrange pieces on a simple grid. A wall for your story, a shelf for finished work, a bench
  for what you're making now, a door for notes.
- **What goes in a Room (owner, 2026-12-27, for when we get there):** "a combination of photos videos or word post that they
  can move around". So the pieces are the person's own photos, videos and written posts, mixed freely and moved by drag or
  keyboard. Videos still wait for the hosting and safety checks they need; the space for them is planned from the start.
- **Your building in the City:** choose its roof, door, windows, lamps and plants. Everyone flying over sees it.
- Every piece is free from the first day and drawn by us. Nothing is a copy of either game: no blocks-and-pixels look.
- Build privately, undo anything, and publish when you like it. Any combination stays readable.
- Still true: one gold window is one post, and height means nothing. Style shows taste, never status.

### 3b. Make things from other people's methods (from Minecraft)
This is "posts you can use", the central point of the app. A route is written like a recipe:

| Part | Example |
| --- | --- |
| **What it makes** | A printed newsletter |
| **What you need** | Three questions for readers, a printer, one evening |
| **Steps** | Ask, cut, lead with the most wanted section, print twenty to test |
| **What went wrong** (optional) | The first paper was too thin |

- **Take this route** puts it on your bench as your own project. In a browser it is a list to tick off. With an engine, the
  engine adapts it to your goal, as drafts you approve.
- **Change it** and publish your version. It always shows whose it grew from.
- **Combine:** use two routes in one project, such as someone's bookbinding with someone else's newsletter.

### 3c. Choose your own goal, and finish it
- "What are you making?" starts a project in your words. Suggestions are offered, never assigned.
- **Finished** is a real moment: the project moves from the bench to the shelf. Then the app says you're done, not "next".

### 3d. See that it mattered
- **"I made this":** someone who finishes your route can send you the result. It is not a reply: one per finished route, no
  conversation under it, and private to you unless you both agree to show it.
- No public counts. You alone see which routes were finished.

### 3e. Make something together
- **Street projects:** neighbours build one thing, such as a guide with ten chapters. Each person fills only their own plot,
  so nobody can spoil another's work. No chat is needed.
- It comes last, because it needs enough people.

### 3f. Explore
- The approved flyover (`/design-preview/city`), with real Rooms, and the list one switch away.
- **Somewhere new:** a button that glides you to one place outside your usual districts, and says why.

**The check for every idea:** does it help someone make, finish, learn or meet? If it only makes them open the app more, it
doesn't go in.

## 4. The first minute

A stranger opens a link to a post, flies down to the Room it came from, and presses **Take this route**. After joining, it is
on their own bench, in their own words. This stays the acceptance test for Phase 6 (roadmap, 2026-12-13).

## 5. Build order

| Step | What | Done when | Needs your yes for |
| --- | --- | --- | --- |
| 1 | Preview of build mode and the recipe card, with sample people | You've tried it and like it | the look |
| 2 | The real City: flyover and list, with real Rooms and posts | It matches the approved preview; blocked people never see each other from the air | – |
| 3 | Build mode for Rooms and buildings | Every combination is readable, and it works by keyboard and on a phone | – |
| 4 | Projects and routes in the browser: write, take, change, combine, finish | The first-minute test passes | – |
| 5 | Routes with an engine: publish one, take one | Nothing leaves without a yes, and a hostile route can't make the engine act | database update v8 |
| 6 | "I made this" | One per finished route; it can be hidden and reported | – |
| 7 | Safety for opening up: appeals, legal request forms, terms, privacy notice | Every launch gate in [roadmap.md](roadmap.md) is met | legal owner's name |
| 8 | Photos | Scanning works before the first photo is shown | cost, once checked |
| 9 | Street projects | Ten testers finish one together | – |

Steps 1 to 4 need no purchase and work in the private test. Music and video wait until photos have run safely.

**What changes from the approved Phase 6 (Recommendation):**
- Added: build mode, projects, "I made this", street projects, "Somewhere new".
- Photos come first; music and video move later, because each adds cost and safety work.
- People choose their own district. An engine can suggest one; the City itself runs no AI, so it adds no AI bill.

## 6. How we'll know it works

We will not measure time spent or days in a row. We look at totals only, never at one person, with no outside tracking:

1. Of the people who join, how many make something in their first visit?
2. Of the routes taken, how many are finished?
3. Of the routes finished, how many led to a new version?
4. One question, now and then: "Was this visit worth your time?"

## 7. Risks

| Risk | Answer |
| --- | --- |
| It feels like a toy | Our own architecture and materials, no cartoon look; the preview is judged first |
| Too many features | "Posts you can use" is the centre. Anything that doesn't serve it can be cut, street projects first |
| An empty city | Open by invitation, one district at a time |
| A route that is dangerous or a trap | Routes are plain text and always drafts; report and block from the start |
| "I made this" becomes a comment box | One per finished route, no conversation, hidden or reported like a note |
| Building becomes showing off | No rare, paid or earned pieces |

## 8. Decisions

**Decided (owner, 2026-12-27):** this direction, including what we leave out for good (§2), "I made this" (§3d) and photos before
music and video. His aim: the platform must stand out and give people a unique experience, and it already draws on enough
sources. So **no further features are added to Phase 6**; new ideas go below.

**Parked, not approved: an AI stand-in.** The owner asked whether each person could have an AI version of themselves instead
of an avatar. Recommendation: a stand-in that speaks *for* a person, never *as* them. It is always labelled, answers only from
what they already share, and hands over to them. It could start as "ask my Room a question" and join Encounters in Phase 9.
Open problems: it stops when the owner's computer is off, browser-only members have no engine, and today's small model is not
reliable enough to speak to strangers.

**Still needed:** the owner's review of the preview, then a yes for database update v8 (step 5), any cost for photo scanning
(step 8), and the legal owner's name (step 7).

## Sources (read 2026-12-27)

1. Ryan, Rigby, Przybylski, 2006: [paper](https://www.rochester.edu/warner/lida/wp-content/uploads/2022/11/02bfe513dd59366750000000.pdf) (abstract), [university summary](https://www.rochester.edu/news/printable.php?id=2719)
2. [Conversation with Will Wright](https://www.gamestudies.org/0102/pearce), Game Studies, 2001
3. [Fast Company on 25 years of The Sims](https://www.fastcompany.com/91268974/the-reason-why-25-years-later-the-sims-is-more-popular-than-eve)
4. [Quantic Foundry, Minecraft audience report](https://quanticfoundry.com/wp-content/uploads/2017/05/Example-Audience-Report-Minecraft.pdf), 2017 (its published example; figures not reproduced here)
5. [Pixels and people](https://publikationen.bibliothek.kit.edu/1000179932/157631485), Doan and others (read in part)
6. [Crafting Closeness](https://dspace.library.uvic.ca/bitstreams/348d2946-de1a-45aa-b3e8-40af8a72c238/download), Berger, University of Victoria thesis (read in part)
7. [The IKEA effect](https://dash.harvard.edu/handle/1/12136084), Norton, Mochon, Ariely, 2012 (abstract)
8. [Weinstein, Przybylski, Murayama, 2017](https://pmc.ncbi.nlm.nih.gov/articles/PMC5624294) (read in part)
9. [Deci, Koestner, Ryan, 1999](https://pubmed.ncbi.nlm.nih.gov/10589297/) (abstract)
10. [Meta-analysis of gamified learning, 2023](https://link.springer.com/article/10.1007/s11423-023-10337-7) (abstract)
11. [Science News on the verdict](https://www.sciencenews.org/article/social-media-addictive-meta-youtube), 2026-03-26 (summary)
