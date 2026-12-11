import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/agents/action-button";
import { TaskStatusTag } from "@/components/agents/tags";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { ListSkeleton } from "@/components/ui/skeleton";
import { PriorityTag } from "@/components/ui/tag";
import { TASK_LIMITS, TASK_STATUSES, taskStatusLabels, type TaskStatus } from "@/lib/domain/agent-tasks";
import { isOneOf } from "@/lib/domain/validation";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/format";
import { listTasks } from "@/server/services/agent-tasks";
import { getWorkspaceContext } from "@/server/workspace-context";
import { runQueueAction } from "../actions";

export const metadata: Metadata = {
  title: "Agent tasks",
  description: "Create, queue, run and track tasks for your agents.",
};

export default function TasksPage({ searchParams }: PageProps<"/agents/tasks">) {
  return (
    <>
      <PageHeader
        title="Tasks"
        description={`Assign work to agents, queue it, and run the queue in batches of up to ${TASK_LIMITS.runBatch}. Nothing runs in the background: every run starts when you start it.`}
        actions={
          <Link href="/agents/tasks/new" className={buttonStyles("primary")}>
            <Icon name="plus" className="size-4" />
            New task
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton />}>
        <TaskBoard searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function TaskBoard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { status: rawStatus } = await searchParams;
  const status = typeof rawStatus === "string" && isOneOf(TASK_STATUSES, rawStatus) ? (rawStatus as TaskStatus) : undefined;
  const { tasks, counts } = await listTasks(await getWorkspaceContext(), { status });
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);

  return (
    <>
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <nav aria-label="Filter by status" className="overflow-x-auto">
          <ul className="flex gap-1.5">
            {[undefined, ...TASK_STATUSES].map((value) => {
              const active = value === status;
              return (
                <li key={value ?? "all"}>
                  <Link
                    href={value ? `/agents/tasks?status=${value}` : "/agents/tasks"}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-control px-3 py-1.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset transition-colors",
                      active
                        ? "bg-accent-soft text-accent-strong ring-accent/30"
                        : "bg-surface text-ink-muted ring-line-strong hover:text-ink",
                    )}
                  >
                    {value ? taskStatusLabels[value] : "All"}
                    <span className="tabular-nums text-ink-subtle">{value ? counts[value] : total}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <ActionButton
          action={runQueueAction}
          variant="secondary"
          pendingLabel="Running queue…"
          disabled={counts.queued === 0}
          title={counts.queued === 0 ? "Queue a task first" : `Runs up to ${TASK_LIMITS.runBatch} ready queued tasks, highest priority first`}
        >
          <Icon name="play" className="size-4" />
          Run queue ({counts.queued})
        </ActionButton>
      </div>

      {tasks.length === 0 ? (
        <EmptyState
          icon="queue"
          title={status ? `No ${taskStatusLabels[status].toLowerCase()} tasks` : "No tasks yet"}
          description="Tasks describe a written deliverable for one agent. Create one, assign an agent and run it."
        >
          <Link href="/agents/tasks/new" className={buttonStyles("secondary")}>
            New task
          </Link>
        </EmptyState>
      ) : (
        <ul className="overflow-hidden rounded-card bg-surface shadow-card ring-1 ring-inset ring-line divide-y divide-line">
          {tasks.map((task) => (
            <li key={task.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <Link href={`/agents/tasks/${task.id}`} className="font-medium break-words hover:text-accent-strong">
                  {task.title}
                </Link>
                <p className="mt-0.5 text-xs text-ink-subtle">
                  {task.agentName ?? "Unassigned"}
                  {task.projectName ? ` · ${task.projectName}` : ""}
                  {task.coordinationId ? " · part of a coordination" : ""} · updated {formatDateTime(task.updatedAt)}
                </p>
              </div>
              <span className="flex shrink-0 gap-2">
                <PriorityTag priority={task.priority} />
                <TaskStatusTag status={task.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
