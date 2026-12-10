# CLAUDE.md — standing rules for every session

Also read `AGENTS.md`: this project uses a Next.js version with breaking changes; check
`node_modules/next/dist/docs/` before writing Next.js code.

## 1. Project

**Evolution Engine** is an open, user-directed, continuously improving AI agent ecosystem.

- Stack: Next.js / TypeScript, SQLite (Node's built-in `node:sqlite`), local Ollama `qwen2.5:3b` at
  an 8,192-token context. Anthropic, OpenAI and Gemini providers sit behind one interface
  (`server/ai/`).
- Location: `C:\dev\evolution-engine` on Windows.
- Roadmap: `lib/navigation.ts` (`roadmapPhases`) and `README.md`.
- Current phase: **3 — Agent workforce**, finishing (`docs/phase-3-checklist.md`).

## 2. Owner and workflow

The owner is learning to program and pastes assignments written by an architect assistant.

- Minimize the owner's manual effort: do all verification, server start/stop, backups, commits and
  pushes yourself.
- Ask the owner to run something only when it is truly impossible for you (e.g. a sign-in). Then give
  exact PowerShell commands, starting with `cd C:\dev\evolution-engine`.

## 3. Standing rules

- **Secrets:** never print API keys, passwords, tokens or `.env.local` values. Never edit `.env.local`
  or Ollama settings unless the assignment says so.
- **Experiments and live checks:** port **3123** with `.data/local-ai-test.sqlite`, settings passed as
  process environment variables. Never write to the main database (`.data/evolution-engine.sqlite`)
  during development.
- **Port 3000** belongs to the owner's dev server. If it is running, never stop it; if it blocks your
  work, say so.
- **Before any change that will migrate the main database:** make a dated backup of it (only while the
  owner's server is stopped) and verify the copy with `PRAGMA integrity_check`.
- **STOP and ask before:** adding dependencies, database migrations, paid API calls, deleting data,
  rewriting history, or any product decision the assignment doesn't settle.
- **Inspect before modifying.** Don't rebuild working systems. Small, focused changes.
- **Quality bar:** full test suite, lint, strict type check and production build must pass
  (`npm.cmd test`, `npm.cmd run lint`, `npx.cmd tsc --noEmit --strict`, `npm.cmd run build`). Logic
  changes get tests, plus a deliberate break to prove the tests catch it. User-facing changes get a
  live check on 3123.
- **Git:** one commit per logical change; keep the author identity; never reset, rebase or
  force-push. After ALL checks pass, push normally to `origin main` and confirm `main` is level with
  `origin/main`. If the push needs a sign-in or fails, stop and report.

## 4. Design principles (every user-facing change)

Feature-rich, but with Apple-level minimalism. A new user should feel it is fresh, yet know how to use
it at once because the layout follows patterns they already know.

- Familiar patterns over novel ones (sidebar navigation, message box at the bottom, primary action
  top-right or bottom-right).
- One clear primary action per screen; secondary actions stay quiet.
- Progressive disclosure: advanced details collapsed by default.
- Plain language everywhere; no internal jargon in the UI. Errors say what happened and what to do
  next.
- Design every state: empty, loading, error, success.
- Sensible defaults, fewest possible clicks, immediate feedback.
- Reuse the existing design system and components (`components/ui/`); consistent spacing and type.
- Accessible: keyboard usable, readable contrast, clear focus states.

## 5. Report format

Plain language, short. Mark work as **implemented / tested / partial / proposed / not investigated**.
End every report with **"NEEDS YOUR DECISION:"** followed by the items, or "None".
