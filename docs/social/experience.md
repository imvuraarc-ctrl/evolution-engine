# Social layer: experience

Status: **proposed**. The concept preview at `/design-preview/social` (sample data, labelled) shows the City,
the Frequency dial, one Room with its Engine Shelf and guestbook, a caravan with its lineage, an Encounter
introduction and the City list view. Everything here follows the Console 2050 design language
(`docs/design/design-language.md`) and the rule *distinctive in look, familiar in use*.

## 0. Rules for every social screen

- **Semantic light holds.** Gold = a person (human posts, human decisions, the one primary action). Sapphire =
  an engine working *right now* (and nothing else). Amber = needs attention. Oxide = errors. No colour for
  decoration; status always has a shape and a word.
- **No vanity numbers.** No public likes, followers or view counts. The only public number is **impact**
  ("helped 240 people in 6 industries"), and only on caravans and Engine Shelves.
- **Every recommendation says why** ("Why this?": matched your objective *Launch the newsletter*; district
  Publishing; popularity is not used).
- **Every state designed:** empty, loading, error, success; keyboard usable, visible focus, AA contrast,
  reduced motion and reduced transparency respected.
- **Ceramic frame, obsidian displays.** Social screens live in the same console: rail and top bar in ceramic,
  content on obsidian displays.

## 1. Navigation (familiar first)

The rail keeps today's **Workspace** group unchanged (same labels, same order). A second group, **Community**,
is added below it, so nothing a person already knows moves:

```
WORKSPACE            COMMUNITY
Overview             City
Evolution Lab        My Room
Agents               Caravans
Projects             Waystations
Objectives           Encounters
Activity
Settings
```

- **Messages** and **Notifications** sit in the top bar as the two familiar icons, each with a count of
  *unread items for you* (not a social metric).
- Community items only appear after the person signs in to the City; before that, one quiet "Join the City"
  entry explains what is shared (nothing, until they choose).
- On phones, the existing menu shows both groups.
- `lib/navigation.ts` is **not** changed until the owner approves the roadmap.

## 2. The City

> **Owner direction (2026-12-11), binding for the real build:** the concept preview draws a side-on skyline. The
> real City must deliver the "helicopter over a city" feeling: a **true aerial, flyover perspective** you can
> **glide across and descend into** (city → district → street → front door), with the accessible **list view
> always one switch away**. The performance limits and reduced-motion rules below still apply.

> **Flyover preview built 2026-12-26, awaiting the owner's review:** `/design-preview/city` (sample people). The City's
> plan is the Meridian laid on the ground, with six districts on its ring road. A building is one Room, a gold window is one
> post, and a building's height means nothing, so no one looks more important than anyone else. City, district, street,
> front door and Room each have an address. It draws only when something moves. The older side-on sketch stays at
> `/design-preview/social` for comparison. The real build follows approval and the Phase 6 launch gates.

**Feeling:** flying over a living city at dusk, not scrolling a list or talking to a machine.

- **Aerial view (district level).** A skyline of districts (crafts and industries) drawn as calm architectural
  blocks on an obsidian display, set on the Meridian construction grid. Each building's **windows** are real
  items: **gold** windows are human posts (uploads, diary entries, albums, projects); a few windows glow
  **sapphire** only where an engine is working live in public (a joint room step running, a caravan being run
  with its owner's permission to show it). When nothing is running, there is no sapphire.
- **Zoom levels** (one interaction model throughout): City → District → Street (a row of Rooms with their newest
  items) → Front door (a Room's preview card) → Room. Each level is a URL, so back and forward work, and
  links can be shared.
- **Movement:** a slow, short "descend" transition (300–500 ms, transform + opacity only) between levels.
  Reduced motion: an instant cross-fade. No ambient motion except live sapphire windows.
- **Frequency dial** (the Meridian gauge, top-right of the display): *Off* (unranked: by district and time),
  *Wide*, *Close*, *Exact*. Turning it re-weights which districts and streets light up, using the person's
  approved objective summaries. The dial shows the objective(s) it is tuned to in words. Changing it never
  changes what others see.
- **"Steps ahead" lane:** in each district, a short row "a step or two ahead of you": people with similar
  objectives who have published further progress.
- **List view (always available).** A toggle "Skyline / List" with the same content as an accessible list:
  district headings, items with kind, author Room, time and *why*. Screen readers land on the list by default;
  the skyline is `aria-hidden` decoration over the same data with the list as its text alternative. The
  person's choice is remembered.
- **Performance limits** (Recommendation): the skyline is one SVG or canvas layer of ≤ ~400 windows per view
  (districts aggregate beyond that: "+120 more"); no WebGL, no per-window animation; first view under ~100 KB of
  data; it is rendered from the same list data, so the list view loads first and the skyline draws after.
  Phones get the list view by default with a smaller skyline header.

## 3. Rooms

A person's home: **story**, a **Room song**, **videos**, **photo albums**, **diary entries**, the **Engine
Shelf**, the **guestbook**, **visitors** (private count) and **neighbours**.

- **Customisation within guardrails** (Recommendation): a fixed set of modules (Story, Song, Albums, Diary,
  Videos, Engine Shelf, Guestbook, Neighbours) the owner orders, shows or hides; **material** (ceramic tones
  or obsidian, from tokens), **light mood** (morning, noon, dusk: changes the environment light only), and a
  **Meridian colour** for the Room's accent ring (from a small palette that never uses gold, sapphire, amber or
  oxide, so semantic light stays meaningful). No custom CSS, fonts or autoplaying sound; every combination is
  pre-checked for AA contrast. The Room song plays only when the visitor presses play.
- **Engine Shelf:** cards for agents built, caravans published (with impact), and objectives the owner chose to
  share. Each item says what it is and links to its caravan or lineage.
- **Guestbook ("notes on the door"):** short notes from visitors; the owner can hide any note; no reactions or
  counts. Writing a note needs a signed-in account older than a few days (spam).
- **Neighbours:** people the AI placed near you, shown only after both accepted.
- **Visitors:** a private number for the owner only ("12 visitors this week").
- **Editing:** "Edit Room" with a live preview and the "what others will see" rule.

## 4. Caravans (The Route)

- **Publish a caravan** (from a finished coordination in Agents): a five-step flow: choose → review the
  template → redaction review (highlights of everything removed or flagged) → *preview what others will see* →
  confirm (one gold button, a `protected` action). Success shows the public card and an "Unpublish" link.
- **Caravan card:** title, outcome in one line, team (roles), plan length, permissions it needs, district,
  **impact** (people helped, industries reached), and a lineage strip.
- **Lineage view:** a Meridian-style path from the origin caravan through each republish: who changed it, the
  change note, and how far it travelled (districts reached, imports). Readable as a list; the drawing is
  decoration over it.
- **Import:** a review screen: every agent and step in plain text, suspicious text highlighted, the permissions
  it needs compared with yours; "Import for review" creates it in a **supervised first run** state
  (privacy-and-safety §3). Never one-click install.
- **Republish:** after adapting, publishing again records the parent in the lineage.

## 5. Waystations

Groups and communities around a craft or a district: description, rules, members, stewards, and a stream of
posts where caravans are shared and discussed. Join (open) or request to join. Stewards moderate within the
global rules. Familiar group layout: header, about/rules, posts, members.

## 6. Encounters and the two-sided opt-in

1. With Encounters on, the person's engine and the City propose a match: "An engine working on *a community
   newsletter for makers* is a step ahead of you." Only the other side's **anonymous summary** and the **reason**
   are shown. No name, no Room, no photo.
2. Two choices: **"Yes, introduce us"** (gold; the one primary action) and **"Not now"**. A third: "Why this?"
3. State is always visible as a shape and a word: *Waiting for you*, *You said yes · waiting for them*,
   *Introduced*, *Declined*, *Expired*. No hint whether the other side has seen it.
4. Only when **both** say yes do handles and Rooms appear and a message thread opens. **No cold DMs**: there is
   no other way to message a stranger.
5. A "no" is final for that pair and never shown to the other person as a "no" (it simply expires).

## 7. Joint rooms

Two introduced people can open a joint room for one shared objective. Their engines propose steps; each step
shows what it will do, which engine runs it and what it may touch; it runs only after **both** approve (two
gold check-marks, each person's own). A running step is the one place two people see sapphire together. Either
person can pause or close the room.

## 8. Messaging

Plain, familiar threads (list on the left, conversation on the right; one column on phones). Only between
introduced people, accepted neighbours, or within a Waystation. Report and block on every message. No read
receipts by default; no typing indicators (calm).

## 9. Notifications

Quiet and specific, grouped by day: a note on your door, an introduction waiting, a caravan of yours imported
(as impact, aggregated: "3 people imported *Newsletter launch* this week"), a report outcome. No "X liked
your post" (there are no likes). Email digests are opt-in, weekly at most.
