# Evo Engine

Evo Engine (formerly Evolution Engine) is a personal workspace that turns objectives into organized work. You keep projects
and objectives in it, ask the **Evolution Lab** about them or have it propose plans that you approve,
and hand written tasks to a small team of AI **agents** under your supervision. It runs on your own
computer, stores everything in a local SQLite file, and can use a local model (Ollama) so nothing
leaves the machine.

## Roadmap

The phases come from `lib/navigation.ts` (`roadmapPhases`), which is also what the app shows.
The app is currently in **Phase 4**.

| Phase | Name | Goal | Status |
| --- | --- | --- | --- |
| 0 | Foundation | Workspace shell, navigation and design system | Done |
| 1 | Persistent workspace | Projects, objectives and an activity log, saved locally | Done (no dedicated automated tests yet) |
| 2 | Intelligence foundation | AI conversations with workspace context and plan proposals | Done (chat budgeting and limits tested; plan flow lightly tested) |
| 3 | Agent workforce | Configurable agents, task queue, runtime and supervised coordination | Done, closed out 2026-12-11, see [docs/phase-3-checklist.md](docs/phase-3-checklist.md) |
| 4 | Home & the engine's voice | Top navigation, Home as your feed, and an engine that works for you in three tiers: on its own with Undo, by your rules, or only with your yes | In progress (owner approved the preview 2026-12-12) |
| 5 | Accounts & cloud data | Sign-in, the hosted City service and multiple workspaces; browser sign-up and a Room for people with no engine installed | Not started |
| 6 | Social: Rooms & the City | Personal Rooms, uploads placed in districts, the City and its list view, guestbooks, safety tools, and text-only routes: “Take this route” adapts someone’s method to your goal | Not started |
| 7 | Sandboxed execution | Build and test in isolated environments | Not started |
| 8 | Social: Executable routes & Waystations | Routes with tools or code, run in the sandbox under your own permissions, with lineage; communities | Not started |
| 9 | Social: Frequency & Encounters | Opt-in tuning to your objectives and two-sided introductions | Not started |
| 10 | Social: Joint rooms | Shared objectives where both people approve every step | Not started |
| 11 | Deploy & maintain | Ship to your own destinations with rollback; later, a hosted carpet as a paid tier | Not started |
| 12 | Graduated autonomy | Policy-governed autonomy that keeps improving | Not started |
| 13 | Federation (optional) | Communities can run their own City | Not started |

Approved by the owner on 2026-12-13 ([docs/social/roadmap-proposal-2026-12-13.md](docs/social/roadmap-proposal-2026-12-13.md)):
people can join the City from a browser with no engine installed (Phase 5); the first social release includes
text-only routes (agent roles, instructions and a plan; nothing executes beyond what agents can already do), while
executable routes wait for sandboxed execution (Phase 8). A browser-only person's carpet is their Room at launch;
an in-browser model becomes the free carpet once tested; a hosted carpet is the paid tier later, and nothing is
bought without the owner's approval.

Phase 4 follows the owner-approved spec in [docs/social/feed.md](docs/social/feed.md) (preview at `/design-preview/home`); the social
phases (6, 8, 9, 10, 13) follow the owner-approved plan in [docs/social/roadmap.md](docs/social/roadmap.md). Console 2050
rollout Stage 2 and the Phase 3 close-out are done; the owner approved the preview on 2026-12-12 and Phase 4 is being built.

## Requirements

- **Windows** (the commands below use PowerShell; the app itself is plain Node.js).
- **Node.js 22.13 or newer** (`package.json` → `engines`). The database uses Node's built-in
  `node:sqlite`, so no database server is needed.
- **Ollama** with the **`qwen2.5:3b`** model for local AI (`ollama pull qwen2.5:3b`). Cloud providers
  (Anthropic, OpenAI, Gemini) are supported but optional, and they cost money.

## Setup (Windows)

```powershell
cd C:\dev\evolution-engine
npm.cmd ci
Copy-Item .env.example .env.local
```

Then edit `.env.local`. It is git-ignored and read only by the server. `.env.example` explains every
setting. The ones that matter for a local setup:

| Setting | What it is for |
| --- | --- |
| `EVOLUTION_AI_PROVIDER` | Which provider answers: `local`, `anthropic`, `openai` or `gemini`. Empty means AI is off. |
| `LOCAL_AI_BASE_URL` | The Ollama endpoint (use `127.0.0.1`, not `localhost`, on Windows). |
| `LOCAL_AI_MODEL` | The model name, e.g. `qwen2.5:3b`. |
| `LOCAL_AI_CONTEXT_TOKENS` | The model's context window. Match Ollama's `OLLAMA_CONTEXT_LENGTH`. |
| `LOCAL_AI_TIMEOUT_MS` | How long one local request may take. Slow CPU-only models need more than the default. |
| `EVOLUTION_AI_DAILY_TOKEN_LIMIT` | Optional daily token budget (default 300,000). |
| `EVOLUTION_ENGINE_DB_PATH` | Optional database file; leave it unset (commented out) for the main database. |

API keys for cloud providers go in `.env.local` too, and are never sent to the browser.

## Running

```powershell
cd C:\dev\evolution-engine
npm.cmd run dev
```

Open <http://localhost:3000> (or <http://127.0.0.1:3000>). The database is created and migrated
automatically on first use.

**Local only:** `npm run dev` and `npm run start` bind to `127.0.0.1`, so other devices on your network
cannot reach the app. That is deliberate until sign-in exists (Phase 5).

### How the engine runs

The engine (Home's machine voice) runs **inside the app's server process**, so it works only while the
app is running; nothing runs while it is closed, and nothing is caught up later except the most recent
missed check-in, once.

- A check every 30 seconds (`server/engine/scheduler.ts`, started by `instrumentation.ts`) looks for due
  work: a reaction to a new post (about a minute after posting, at most one per post), a check-in at
  08:00, 13:00 or 18:00, and the owner's daily rules. Quiet hours (21:00–07:00) and Pause skip all of it.
- Every run first claims a unique slot in the database, so a restart or a second server never runs the
  same thing twice.
- The engine is its own permission actor with its own share of the limits: 60,000 tokens a day and 2 of
  the 8 requests a minute. It can only create tasks and objectives (with Undo for 7 days) and suggest;
  anything protected (cloud AI, publishing, messaging, spending, deleting) becomes an approval request
  that only you can decide.
- All of it is editable in Settings → What the engine knows. `EVOLUTION_ENGINE_SCHEDULER=off` turns the
  scheduler off for a server.

## Testing

```powershell
npm.cmd test                  # all tests (Node's built-in test runner)
npm.cmd run lint              # ESLint
npx.cmd tsc --noEmit --strict # strict type check
npm.cmd run build             # production build
```

The tests never call a real AI provider (they use a fake model) and never touch your databases: each
test file creates a temporary database and deletes it afterwards.

### End-to-end tests (in a real browser)

```powershell
npx.cmd playwright install chromium   # once, after npm install (downloads the test browser)
npm.cmd run test:e2e                  # builds the app, then runs the browser tests
```

These click through the main flows (projects, objectives, Lab chat and plans, agents, tasks,
coordination) in Chromium. Each run starts the app on `127.0.0.1:3123` with its own fresh temporary
database, deleted when the run ends, and a small fake AI server on `127.0.0.1:3124`. Neither Ollama nor
a paid provider is involved. Ports 3123 and 3124 must be free. Full-page screenshots of every main screen
are saved to `.e2e-artifacts/screenshots/` (not committed). Add `-- --no-build` to reuse the last build,
or `-- --headed` to watch.

## Databases

- **Main database:** `.data/evolution-engine.sqlite`, used whenever `EVOLUTION_ENGINE_DB_PATH` is not
  set. This is your real workspace.
- **Test database:** `.data/local-ai-test.sqlite`, an isolated copy for trying things against a live
  model. Point a server at it with the `EVOLUTION_ENGINE_DB_PATH` environment variable, on a different
  port, so the main database is never touched:

  ```powershell
  $env:EVOLUTION_ENGINE_DB_PATH = "C:\dev\evolution-engine\.data\local-ai-test.sqlite"
  npm.cmd run dev -- --port 3123
  ```

- `.data/` is git-ignored: the databases are not in the repository and are not backed up by Git.

**Backup habit:** before anything that changes the database's structure (a new migration ships with
the code and runs on the next start), stop the server and copy the file, e.g.
`.data/evolution-engine.backup-before-v6-YYYY-MM-DD.sqlite`. Copy it only while the server is stopped.

## Safety

What the AI can and cannot do today, as enforced by the server (`lib/domain/permissions.ts`,
`server/security/permissions.ts`):

- **No external actions.** Agents and the Lab only produce text for you to review. Acting in other
  apps or accounts, publishing anything, and spending or transferring money exist only as switched-off
  permissions, refused for everyone. Agents have no tools, no web access and cannot run code.
- **Three permission levels.** *Autonomous* actions are routine and stay inside the app. *Policy*
  actions are allowed within enforced limits. *Protected* actions always need your explicit
  confirmation.
- **Confirmation required** to turn a plan's objectives into real objectives (`plan.apply`) and to
  approve a coordination's task plan (`coordination.approve`). An agent can never give that
  confirmation.
- **The engine** (Home) is its own actor: it may read the workspace, create tasks and objectives, and
  run an agent only under a rule you made, within its own share of the limits. Protected actions are
  refused for it outright; it can only ask, through an approval request.
- **People only:** only a person can start agent runs, manage agents and tasks, or chat with the
  Lab. An agent may only record its own task result and, as a coordinator, propose tasks that stay
  inactive until you approve them.
- **Rate limit:** 8 AI requests per minute, shared by chat (including retries) and agent runs.
- **Daily budget:** a daily token budget (default 300,000, `EVOLUTION_AI_DAILY_TOKEN_LIMIT`) shared by
  chat and agents; it resets at local midnight.
- **Audit trail:** refusals, confirmed protected actions and every permitted chat request are written
  to an authorization log in the database; agent runs and task changes are recorded with who did them.
- **Size limits:** every request is fitted to the model's context window before it is sent, and
  refused with a clear message if it cannot fit.
