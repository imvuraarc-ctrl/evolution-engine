import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AssignForm } from "@/components/agents/assign-form";
import { EventFeed } from "@/components/agents/event-feed";
import { RunHistory } from "@/components/agents/run-history";
import { TaskStatusTag } from "@/components/agents/tags";
import { TaskControls } from "@/components/agents/task-controls";
import { BackLink } from "@/components/ui/back-link";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { ListSkeleton, Skeleton } from "@/components/ui/skeleton";
import { PriorityTag } from "@/components/ui/tag";
import { TASK_LIMITS, wasMarkedDone } from "@/lib/domain/agent-tasks";
import { formatDateTime } from "@/lib/format";
import { getTaskDetail, listAssignableAgents } from "@/server/services/agent-tasks";
import { getWorkspaceContext } from "@/server/workspace-context";
import { assignTaskAction } from "../../actions";

export const metadata: Metadata = { title: "Task" };

export default function TaskPage({ params }: PageProps<"/agents/tasks/[taskId]">) {
  return (
    <>
      <BackLink href="/agents/tasks">All tasks</BackLink>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <ListSkeleton />
          </div>
        }
      >
        <TaskDetail params={params} />
      </Suspense>
    </>
  );
}

async function TaskDetail({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  const ctx = await getWorkspaceContext();
  const [detail, agents] = await Promise.all([getTaskDetail(ctx, taskId), listAssignableAgents(ctx)]);
  if (!detail) notFound();
  const { task, dependencies, readiness, retryBlock, runs, events } = detail;
  const assignable = ["pending", "queued", "failed"].includes(task.status);
  const assignedAgent = agents.find((a) => a.id === task.agentId);

  const timeline = [
    { label: "Created", at: task.createdAt },
    { label: "Queued", at: task.queuedAt },
    { label: "Started", at: task.startedAt },
    { label: task.status === "cancelled" ? "Cancelled" : task.status === "failed" ? "Failed" : "Completed", at: task.completedAt },
  ].filter((step) => step.at);

  return (
    <>
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p data-ui="eyebrow" className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Agent task</p>
            <TaskStatusTag status={task.status} />
            <PriorityTag priority={task.priority} />
          </div>
          <h1 data-ui="page-title" className="text-3xl font-semibold tracking-tight break-words text-balance">{task.title}</h1>
          <p className="mt-2 text-sm text-ink-subtle">
            {task.projectId ? (
              <Link href={`/projects/${task.projectId}`} className="hover:text-accent-strong">
                {task.projectName}
              </Link>
            ) : (
              "No project"
            )}
            {task.objectiveTitle ? ` · ${task.objectiveTitle}` : ""}
            {task.coordinationId ? (
              <>
                {" · "}
                <Link href={`/agents/coordination/${task.coordinationId}`} data-ui="text-link" className="text-accent-strong hover:underline">
                  View coordination
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <TaskControls
          task={task}
          ready={readiness.ready}
          readyReason={readiness.ready ? undefined : readiness.reason}
          retryBlock={retryBlock}
        />
      </header>

      {!readiness.ready && (task.status === "pending" || task.status === "queued") ? (
        <p role="status" className="mb-6 flex items-start gap-2 rounded-card bg-surface-tint p-4 text-sm text-ink-muted ring-1 ring-inset ring-line">
          <Icon name="clock" className="mt-0.5 size-4 shrink-0" />
          Not ready to run: {readiness.reason}
        </p>
      ) : null}
      {task.status === "failed" && retryBlock ? (
        <p role="status" className="mb-6 flex items-start gap-2 rounded-card bg-surface-tint p-4 text-sm text-ink-muted ring-1 ring-inset ring-line">
          <Icon name="ban" className="mt-0.5 size-4 shrink-0" />
          Cannot be retried: {retryBlock}
        </p>
      ) : null}
      {assignedAgent && assignedAgent.status !== "active" && (task.status === "pending" || task.status === "queued") ? (
        <p role="status" className="mb-6 flex items-start gap-2 rounded-card bg-warning-soft p-4 text-sm text-warning ring-1 ring-inset ring-warning/25">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          {assignedAgent.name} is inactive. Activate it or assign another agent before running.
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card aria-labelledby="brief-title">
            <CardHeader id="brief-title" title="Brief" description="What the agent is asked to produce." />
            <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink-muted">{task.description}</p>
          </Card>

          <Card aria-labelledby="result-title">
            <CardHeader
              id="result-title"
              title="Result"
              description={
                wasMarkedDone(task)
                  ? "You did this one yourself."
                  : task.status === "completed"
                  ? "Produced by the agent. Review it before relying on it."
                  : "The agent's output appears here when the task completes."
              }
            />
            {task.result ? (
              <pre className="max-h-[32rem] overflow-auto rounded-xl bg-surface-tint p-4 font-sans text-sm leading-relaxed whitespace-pre-wrap break-words ring-1 ring-inset ring-line">
                {task.result}
              </pre>
            ) : task.errorMessage ? (
              <p className="rounded-xl bg-danger-soft p-4 text-sm text-danger ring-1 ring-inset ring-danger/20">
                {task.status === "failed" ? null : <span className="font-medium">Previous attempt failed: </span>}
                <span className="font-mono text-xs">{task.errorCode}</span> — {task.errorMessage}
              </p>
            ) : (
              <p className="text-sm text-ink-subtle">{wasMarkedDone(task) ? "You marked this task as done." : "No result yet."}</p>
            )}
          </Card>

          <Card aria-labelledby="runs-title">
            <CardHeader
              id="runs-title"
              title="Execution history"
              description={`${task.attempts} of ${TASK_LIMITS.maxAttempts} attempts used.`}
            />
            <RunHistory runs={runs} showTask={false} />
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card aria-labelledby="assign-title">
            <CardHeader id="assign-title" title="Assignment" />
            {assignable ? (
              <AssignForm action={assignTaskAction.bind(null, task.id)} agents={agents} currentAgentId={task.agentId} />
            ) : (
              <p className="text-sm">
                {task.agentId ? (
                  <Link href={`/agents/${task.agentId}`} data-ui="text-link" className="font-medium text-accent-strong hover:underline">
                    {task.agentName}
                  </Link>
                ) : (
                  "Unassigned"
                )}
              </p>
            )}
          </Card>

          {dependencies.length ? (
            <Card aria-labelledby="deps-title">
              <CardHeader id="deps-title" title="Depends on" description="These must complete first; their results are passed to this agent." />
              <ul className="space-y-2">
                {dependencies.map((dep) => (
                  <li key={dep.id} className="flex items-center justify-between gap-2 text-sm">
                    <Link href={`/agents/tasks/${dep.id}`} className="min-w-0 truncate hover:text-accent-strong">
                      {dep.title}
                    </Link>
                    <TaskStatusTag status={dep.status} />
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          <Card aria-labelledby="timeline-title">
            <CardHeader id="timeline-title" title="Timeline" />
            <ol className="space-y-2 text-sm">
              {timeline.map((step) => (
                <li key={step.label} className="flex justify-between gap-3">
                  <span className="text-ink-muted">{step.label}</span>
                  <time dateTime={step.at!} className="text-ink-subtle">
                    {formatDateTime(step.at!)}
                  </time>
                </li>
              ))}
            </ol>
          </Card>

          <Card aria-labelledby="task-audit-title">
            <CardHeader id="task-audit-title" title="Change history" />
            <EventFeed events={events} />
          </Card>
        </div>
      </div>
    </>
  );
}
