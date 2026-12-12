import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionButton } from "@/components/agents/action-button";
import { AssignForm } from "@/components/agents/assign-form";
import { EventFeed } from "@/components/agents/event-feed";
import { RunHistory } from "@/components/agents/run-history";
import { CoordinationStatusTag, TaskStatusTag } from "@/components/agents/tags";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { BackLink } from "@/components/ui/back-link";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { ListSkeleton, Skeleton } from "@/components/ui/skeleton";
import { PriorityTag } from "@/components/ui/tag";
import { TASK_LIMITS } from "@/lib/domain/agent-tasks";
import { getCoordinationDetail } from "@/server/services/coordination";
import { listAssignableAgents } from "@/server/services/agent-tasks";
import { getWorkspaceContext } from "@/server/workspace-context";
import {
  approveCoordinationAction,
  assignTaskAction,
  cancelCoordinationAction,
  consolidateReportAction,
  discardProposalAction,
  proposeTasksAction,
  runCoordinationBatchAction,
} from "../../actions";

export const metadata: Metadata = { title: "Coordination" };

export default function CoordinationDetailPage({ params }: PageProps<"/agents/coordination/[coordinationId]">) {
  return (
    <>
      <BackLink href="/agents/coordination">All coordinations</BackLink>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <ListSkeleton />
          </div>
        }
      >
        <CoordinationDetail params={params} />
      </Suspense>
    </>
  );
}

async function CoordinationDetail({ params }: { params: Promise<{ coordinationId: string }> }) {
  const { coordinationId } = await params;
  const ctx = await getWorkspaceContext();
  const [detail, agents] = await Promise.all([getCoordinationDetail(ctx, coordinationId), listAssignableAgents(ctx)]);
  if (!detail) notFound();
  const { coordination: c, tasks, runs, events } = detail;
  const titles = new Map(tasks.map(({ task }) => [task.id, task.title]));
  const live = tasks.filter(({ task }) => task.status !== "cancelled");
  const unassigned = live.filter(({ task }) => !task.agentId).length;
  const readyCount = live.filter(({ readiness }) => readiness.ready).length;
  const doneCount = live.filter(({ task }) => task.status === "completed").length;
  const open = c.status === "draft" || c.status === "proposed" || c.status === "active";

  return (
    <>
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p data-ui="eyebrow" className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Coordination</p>
            <CoordinationStatusTag status={c.status} />
          </div>
          <h1 data-ui="page-title" className="text-3xl font-semibold tracking-tight break-words text-balance">{c.title}</h1>
          <p className="mt-3 leading-relaxed whitespace-pre-line text-ink-muted">{c.goal}</p>
          <p className="mt-2 text-sm text-ink-subtle">
            Coordinator:{" "}
            {c.coordinatorAgentId ? (
              <Link href={`/agents/${c.coordinatorAgentId}`} data-ui="text-link" className="text-accent-strong hover:underline">
                {c.coordinatorName}
              </Link>
            ) : (
              "none"
            )}
            {c.projectName ? ` · ${c.projectName}` : ""}
            {c.objectiveTitle ? ` · ${c.objectiveTitle}` : ""}
            {` · Up to ${c.maxTasks} task${c.maxTasks === 1 ? "" : "s"}`}
          </p>
        </div>
        {open ? (
          <ConfirmDialog
            trigger={
              <>
                <Icon name="ban" className="size-4" />
                Cancel coordination
              </>
            }
            title="Cancel this coordination?"
            description={<p>Pending and queued tasks are cancelled. Completed results and the run history are kept.</p>}
            confirmLabel="Cancel coordination"
            pendingLabel="Cancelling…"
            onConfirm={cancelCoordinationAction.bind(null, c.id)}
          />
        ) : null}
      </header>

      {c.lastError ? (
        <p role="alert" className="mb-6 flex items-start gap-2 rounded-card bg-danger-soft p-4 text-sm text-danger ring-1 ring-inset ring-danger/20">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          Last coordinator request failed: {c.lastError}
        </p>
      ) : null}

      <Card tone="tint" className="mb-6" aria-labelledby="next-title">
        <h2 id="next-title" className="text-sm font-semibold">
          Next step
        </h2>
        {c.status === "draft" ? (
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-muted">Ask the coordinator to propose a task breakdown. This makes one AI request.</p>
            <ActionButton action={proposeTasksAction.bind(null, c.id)} variant="primary" pendingLabel="Coordinator thinking…">
              <Icon name="queue" className="size-4" />
              Propose tasks
            </ActionButton>
          </div>
        ) : c.status === "proposed" ? (
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-muted">
              Review the {live.length} proposed tasks and their assignments below. Nothing can run until you approve.
              {unassigned ? ` ${unassigned} task${unassigned === 1 ? " has" : "s have"} no agent for its role yet.` : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <ActionButton action={discardProposalAction.bind(null, c.id)} variant="ghost" pendingLabel="Discarding…">
                Discard
              </ActionButton>
              <ConfirmDialog
                tone="accent"
                triggerVariant="primary"
                trigger={
                  <>
                    <Icon name="check" className="size-4" />
                    Review & approve
                  </>
                }
                title={`Approve ${live.length} tasks?`}
                description={
                  <>
                    <p>These tasks become eligible to run. Each run still starts only when you start it.</p>
                    <ul className="mt-2 list-disc space-y-0.5 pl-5">
                      {live.map(({ task }) => (
                        <li key={task.id} className="text-ink">
                          {task.title} — {task.agentName ?? "unassigned"}
                        </li>
                      ))}
                    </ul>
                  </>
                }
                confirmLabel="Approve plan"
                pendingLabel="Approving…"
                onConfirm={approveCoordinationAction.bind(null, c.id)}
              />
            </div>
          </div>
        ) : c.status === "active" ? (
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink-muted">
              {doneCount}/{live.length} completed · {readyCount} ready now. Runs up to {TASK_LIMITS.runBatch} ready tasks per batch.
            </p>
            <div className="flex flex-wrap gap-2">
              {/* The one gold action is whichever step comes next: run the ready tasks, or, once none is left, the report. */}
              <ActionButton
                action={consolidateReportAction.bind(null, c.id)}
                variant={readyCount === 0 && doneCount > 0 ? "primary" : "secondary"}
                pendingLabel="Writing report…"
                disabled={doneCount === 0}
                title={doneCount === 0 ? "Run at least one task first" : "The coordinator consolidates completed results"}
              >
                Consolidate report
              </ActionButton>
              <ActionButton
                action={runCoordinationBatchAction.bind(null, c.id)}
                variant={readyCount === 0 && doneCount > 0 ? "secondary" : "primary"}
                pendingLabel="Agents working…"
                disabled={readyCount === 0}
                title={readyCount === 0 ? "No task is ready to run" : undefined}
              >
                <Icon name="play" className="size-4" />
                Run next batch
              </ActionButton>
            </div>
          </div>
        ) : (
          <p className="mt-2 text-sm text-ink-muted">
            This coordination is {c.status}. {c.status === "completed" ? "The final report is below." : ""}
          </p>
        )}
      </Card>

      {c.summary ? (
        <Card className="mb-6" aria-labelledby="summary-title">
          <CardHeader id="summary-title" title="Coordinator's approach" />
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink-muted">{c.summary}</p>
        </Card>
      ) : null}

      <Card className="mb-6" aria-labelledby="tasks-title">
        <CardHeader
          id="tasks-title"
          title="Tasks"
          description={tasks.length ? "Dependencies run first; their results are passed to the tasks that need them." : "No tasks yet."}
        />
        {tasks.length ? (
          <ol className="flex flex-col gap-3">
            {tasks.map(({ task, readiness }, index) => (
              <li key={task.id} className="rounded-xl bg-surface-tint p-4 ring-1 ring-inset ring-line">
                <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-ink-subtle tabular-nums">{index + 1}</span>
                      <Link href={`/agents/tasks/${task.id}`} className="font-medium break-words hover:text-accent-strong">
                        {task.title}
                      </Link>
                      <PriorityTag priority={task.priority} />
                      <TaskStatusTag status={task.status} />
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-muted">{task.description}</p>
                    {task.dependsOn.length ? (
                      <p className="mt-1 text-xs text-ink-subtle">
                        After: {task.dependsOn.map((id) => titles.get(id) ?? "removed task").join(", ")}
                      </p>
                    ) : null}
                    {c.status === "active" && !readiness.ready && (task.status === "pending" || task.status === "queued") ? (
                      <p className="mt-1 text-xs text-warning">{readiness.reason}</p>
                    ) : null}
                  </div>
                  <div className="shrink-0">
                    {["pending", "queued", "failed"].includes(task.status) && c.status !== "cancelled" ? (
                      <AssignForm
                        action={assignTaskAction.bind(null, task.id)}
                        agents={agents}
                        currentAgentId={task.agentId}
                        compact
                      />
                    ) : (
                      <p className="text-sm text-ink-muted">{task.agentName ?? "Unassigned"}</p>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-ink-subtle">Propose tasks to get started.</p>
        )}
      </Card>

      {c.report ? (
        <Card className="mb-6" aria-labelledby="report-title">
          <CardHeader
            id="report-title"
            title={c.status === "completed" ? "Final report" : "Interim report"}
            description="Written by the coordinator from the completed results. Incomplete work is listed from the task records."
          />
          <pre className="max-h-[36rem] overflow-auto rounded-xl bg-surface-tint p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap break-words ring-1 ring-inset ring-line">
            {c.report}
          </pre>
        </Card>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="c-runs-title">
          <CardHeader id="c-runs-title" title="Execution history" description="Coordinator and specialist runs for this goal." />
          <RunHistory runs={runs} />
        </Card>
        <Card aria-labelledby="c-audit-title">
          <CardHeader id="c-audit-title" title="Change history" />
          <EventFeed events={events} />
        </Card>
      </div>
    </>
  );
}
