# Phase 3 — Agent workforce: done-checklist

Phase 3's goal (`lib/navigation.ts`): *configurable agents, task queue, runtime and supervised
coordination*. Statuses below are based on the code and the automated tests as of commit `c03595e`
(155 tests). "Tested" means an automated test exercises the behavior; UI pages have no automated
tests and were checked by hand only.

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
| **Tasks:** queue order by priority, then age (`compareQueueOrder`) | **Partial:** implemented, no test checks the order | — |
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
| **UI:** Headquarters, task and coordination pages, run history, budget details, Retry only when it can work | **Partial:** implemented and checked by hand; no automated UI tests | Data they show: `tests/coordination-cleanup.test.mts`, `tests/budget-display.test.mts` |

## Deliberately left for later phases

- **Phase 4:** sign-in, accounts, roles and membership, multiple workspaces and a hosted database.
  Today there is one personal workspace and a stand-in user (`server/workspace-context.ts`). The app
  listens on `127.0.0.1` only until then.
- **Phase 5:** agents that build, run or test code in isolated environments. Today agents produce
  text only and have no tools.
- **Phase 6:** shipping to external destinations with rollback. `external.execute`,
  `external.publish` and `external.spend` stay switched off for everyone.
- **Phase 7:** autonomy beyond today's rules. There is no background worker: every run is started by
  a person, and coordinators cannot start runs or approve their own plans.
- **Not planned yet:** money budgets per project or agent (only the daily token budget exists) and
  third-party integrations.

## Verdict

**Phase 3 is complete in function, and nearly complete in verification.** Every capability in its goal
is built, and the parts that decide what agents may do — permissions, limits, confirmation, run
finishing and recovery, coordination clean-up — are covered by tests, most of which were checked by
breaking the code on purpose.

What remains before calling it fully done:

1. **A test for queue order** (`compareQueueOrder` / `runReadyTasks` picking urgent before low, then
   oldest first). Small.
2. **A decision on UI testing.** The agent pages have no automated tests. Either accept manual checks
   for Phase 3, or add a few page-level tests (a larger task, and it may need a new dev dependency).

Outside Phase 3 but worth knowing: Phase 1 (projects, objectives, activity) has no dedicated tests,
and the Phase 2 plan flow is only lightly tested.
