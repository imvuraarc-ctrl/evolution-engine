# Phase 3 — Agent workforce: done-checklist

Phase 3's goal (`lib/navigation.ts`): *configurable agents, task queue, runtime and supervised
coordination*. Statuses below are based on the code and the automated tests as of commit `bf956da`: 169 unit
tests (`npm.cmd test`) and 8 end-to-end browser tests (`npm.cmd run test:e2e`, in `e2e/app.spec.ts`).
"Tested" means an automated test exercises the behavior.

## Capabilities

| Capability | Status | Covered by |
| --- | --- | --- |
| **Agents:** create, configure (role, instructions, provider, model), name rules, input checks | Implemented and tested | `tests/task-queue-agents.test.mts` |
| **Agents:** active / inactive / archived, and inactive agents not running | Implemented and tested | `tests/task-queue-agents.test.mts` |
| **Agents:** starter team (only missing roles, safe to run twice) | Implemented and tested | `tests/task-queue-agents.test.mts` |
| **Agents:** pinning a provider and model per agent | Implemented and tested (provider choice and request formats) | `tests/ai-providers.test.mts`, `tests/token-budget.test.mts` |
| **Tasks:** create, assign, queue, cancel, retry, input checks, attempt limit | Implemented and tested | `tests/task-queue-agents.test.mts`, `tests/dependency-integrity.test.mts`, `tests/coordination-cleanup.test.mts` |
| **Tasks:** dependencies, readiness that fails closed, result hand-off | Implemented and tested | `tests/dependency-integrity.test.mts` |
| **Tasks:** running the queue in bounded batches | Implemented and tested | `tests/dependency-integrity.test.mts`, `tests/token-budget.test.mts` |
| **Tasks:** queue order by priority, then age, never ahead of dependencies | Implemented and tested | `tests/queue-order.test.mts` |
| **Runtime:** one request per run, no tools, operating boundaries in the prompt | Implemented and tested | `tests/token-budget.test.mts`, `tests/dependency-integrity.test.mts` |
| **Runtime:** fitting each request to the context window, refusing what cannot fit | Implemented and tested | `tests/token-budget.test.mts`, `tests/budget-display.test.mts` |
| **Runtime:** every run recorded; run and task always agree | Implemented and tested | `tests/run-finishing.test.mts` |
| **Runtime:** a task runs only once when started twice at the same time | Implemented and tested | `tests/dependency-integrity.test.mts`, `tests/run-finishing.test.mts` |
| **Runtime:** recovering interrupted runs (cutoff = longest timeout + 2 min), late results not applied | Implemented and tested | `tests/run-finishing.test.mts`, `tests/coordination-cleanup.test.mts` |
| **Coordination:** coordinator proposes tasks within a chosen limit (1–8) | Implemented and tested | `tests/coordination-limits.test.mts`, `tests/ai-providers.test.mts` |
| **Coordination:** approval needs your confirmation | Implemented and tested | `tests/coordination-limits.test.mts`, `tests/permissions.test.mts` |
| **Coordination:** run in batches, interim and final report | Implemented and tested | `tests/dependency-integrity.test.mts`, `tests/token-budget.test.mts` |
| **Coordination:** discard a proposal, cancel a coordination, no stuck tasks afterwards | Implemented and tested | `tests/coordination-cleanup.test.mts` |
| **Permissions:** three levels, people-only actions, external actions off | Implemented and tested | `tests/permissions.test.mts` |
| **Limits:** 8 AI requests per minute (chat, retries and runs), even when simultaneous | Implemented and tested | `tests/permissions.test.mts`, `tests/task-queue-agents.test.mts` |
| **Limits:** daily token budget, late-result tokens included | Implemented and tested | `tests/permissions.test.mts` |
| **Audit:** authorization log, agent events, run history | Implemented and tested (log and records); pages checked by hand | `tests/permissions.test.mts`, `tests/run-finishing.test.mts` |
| **UI:** every page loads without browser errors; empty states on a fresh workspace | Implemented and tested | `e2e/app.spec.ts` |
| **UI:** Headquarters and starter team, creating and running a task to completion | Implemented and tested | `e2e/app.spec.ts` |
| **UI:** coordination from proposal through approval and batches to the final report | Implemented and tested | `e2e/app.spec.ts` |
| **UI:** Retry hidden for a task in a cancelled coordination (shown for an ordinary failed task) | Implemented and tested | `e2e/app.spec.ts`, `tests/coordination-cleanup.test.mts` |
| **UI (Phases 1–2, smoke only):** project, objective, Lab chat with Context details, too-long refusal, Lab plan with confirmation | Implemented and tested | `e2e/app.spec.ts` |

## Deliberately left for later phases

- **Phase 4:** sign-in, accounts, roles and membership, multiple workspaces and a hosted database.
  Today there is one personal workspace and a stand-in user (`server/workspace-context.ts`). The app
  listens on `127.0.0.1` only until then.
- **Phase 6 (sandboxed execution; was Phase 5 before the 2026-12-11 roadmap):** agents that build, run or test code in isolated environments. Today agents produce
  text only and have no tools.
- **Phase 10 (deploy & maintain; was Phase 6):** shipping to external destinations with rollback. `external.execute`,
  `external.publish` and `external.spend` stay switched off for everyone.
- **Phase 11 (graduated autonomy; was Phase 7):** autonomy beyond today's rules. There is no background worker: every run is started by
  a person, and coordinators cannot start runs or approve their own plans.
- **Not planned yet:** money budgets per project or agent (only the daily token budget exists) and
  third-party integrations.

## Verdict

**Phase 3 is complete.** Every capability in its goal is built and covered by automated tests. The
parts that decide what agents may do (permissions, limits, confirmation, run finishing and recovery,
coordination clean-up) have unit tests, most of them proven by breaking the code on purpose. The pages
a person uses are covered by end-to-end browser tests, which also caught deliberate breaks (Retry shown
again; an error logged in the browser).

Known limits of the end-to-end tests:

- They use a fake AI server with fixed replies, so they check the app's flows and screens, not the
  quality of real model output. Real-model behavior is still checked live on port 3123.
- They run with a 3,072-token context window (so a long message is refused) and make exactly 8 AI
  requests, the per-minute limit. A new AI step in `e2e/app.spec.ts` needs a plan for that limit.
- The failed task for the Retry check is written straight into the run's temporary database: making a
  run fail through the UI would need more AI requests than the limit allows within one minute.

Outside Phase 3: Phase 1 (projects, objectives, activity) and the Phase 2 plan flow now have smoke
tests in the browser, but still no dedicated unit tests.

`CURRENT_PHASE` in `lib/navigation.ts` stays at 3 until you decide to start Phase 4.
