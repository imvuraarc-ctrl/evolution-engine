import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionButton } from "@/components/agents/action-button";
import { EventFeed } from "@/components/agents/event-feed";
import { RunHistory } from "@/components/agents/run-history";
import { AgentStatusTag, RoleTag, TaskStatusTag } from "@/components/agents/tags";
import { BackLink } from "@/components/ui/back-link";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { ListSkeleton, Skeleton } from "@/components/ui/skeleton";
import { PriorityTag } from "@/components/ui/tag";
import { agentProviderLabels, effectiveInstructions, ROLE_DEFINITIONS } from "@/lib/domain/agents";
import { formatDateTime } from "@/lib/format";
import { getAgentDetail } from "@/server/services/agents";
import { getWorkspaceContext } from "@/server/workspace-context";
import { setAgentStatusAction } from "../actions";

export const metadata: Metadata = { title: "Agent" };

export default function AgentPage({ params }: PageProps<"/agents/[agentId]">) {
  return (
    <>
      <BackLink href="/agents">Agent Headquarters</BackLink>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-10 w-2/3" />
            <ListSkeleton />
          </div>
        }
      >
        <AgentDetail params={params} />
      </Suspense>
    </>
  );
}

async function AgentDetail({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const detail = await getAgentDetail(await getWorkspaceContext(), agentId);
  if (!detail) notFound();
  const { agent, tasks, runs, events, providerIssue } = detail;
  const role = ROLE_DEFINITIONS[agent.role];
  const usesDefaults = !agent.instructions;

  return (
    <>
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <RoleTag role={agent.role} />
            <AgentStatusTag status={agent.status} />
          </div>
          <h1 data-ui="page-title" className="text-3xl font-semibold tracking-tight break-words md:text-4xl">{agent.name}</h1>
          <p className="mt-3 leading-relaxed text-ink-muted">{agent.description || role.summary}</p>
          <p className="mt-2 text-sm text-ink-subtle">Produces: {role.produces}</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {agent.status === "active" ? (
            <ActionButton action={setAgentStatusAction.bind(null, agent.id, "inactive")} pendingLabel="Deactivating…">
              Deactivate
            </ActionButton>
          ) : (
            <ActionButton
              action={setAgentStatusAction.bind(null, agent.id, "active")}
              variant="primary"
              pendingLabel="Activating…"
            >
              <Icon name="play" className="size-4" />
              {agent.status === "archived" ? "Restore & activate" : "Activate"}
            </ActionButton>
          )}
          {agent.status !== "archived" ? (
            <ActionButton action={setAgentStatusAction.bind(null, agent.id, "archived")} variant="ghost" pendingLabel="Archiving…">
              Archive
            </ActionButton>
          ) : null}
          <Link href={`/agents/${agent.id}/edit`} className={buttonStyles("secondary", "sm")}>
            <Icon name="edit" className="size-4" />
            Configure
          </Link>
        </div>
      </header>

      {providerIssue && agent.status === "active" ? (
        <p role="status" className="mb-6 flex items-start gap-2 rounded-card bg-warning-soft p-4 text-sm text-warning ring-1 ring-inset ring-warning/25">
          <Icon name="alert" className="mt-0.5 size-4 shrink-0" />
          Runs will fail until this is fixed: {providerIssue}
        </p>
      ) : null}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="instructions-title">
          <CardHeader
            id="instructions-title"
            title="System instructions"
            description={usesDefaults ? `Using the ${role.label} role defaults.` : "Custom instructions for this agent."}
          />
          <p className="rounded-xl bg-surface-tint p-4 text-sm leading-relaxed whitespace-pre-wrap text-ink-muted ring-1 ring-inset ring-line">
            {effectiveInstructions(agent) || "No instructions."}
          </p>
        </Card>
        <Card aria-labelledby="config-title">
          <CardHeader id="config-title" title="Configuration" />
          <dl className="space-y-3 text-sm">
            <div>
              <dt className="text-xs text-ink-subtle">Provider</dt>
              <dd>{agentProviderLabels[agent.provider]}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">Model</dt>
              <dd className="font-mono text-xs">{agent.model ?? "Provider default"}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">Created</dt>
              <dd>{formatDateTime(agent.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">Last updated</dt>
              <dd>{formatDateTime(agent.updatedAt)}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-subtle">Permissions</dt>
              <dd className="text-ink-muted">
                Text output only. May record results on its own tasks
                {agent.role === "coordinator" ? " and propose tasks, up to each coordination's limit, for your approval" : ""}. Cannot start runs,
                create agents or act outside the app.
              </dd>
            </div>
          </dl>
        </Card>
      </div>

      <Card className="mt-6" aria-labelledby="tasks-title">
        <CardHeader
          id="tasks-title"
          title="Assigned tasks"
          description={`${agent.openTaskCount} open · ${agent.completedTaskCount} completed`}
          action={
            <Link href={`/agents/tasks/new?agentId=${agent.id}`} className={buttonStyles("secondary", "sm")}>
              <Icon name="plus" className="size-4" />
              New task
            </Link>
          }
        />
        {tasks.length === 0 ? (
          <EmptyState icon="queue" title="No tasks yet" description="Tasks assigned to this agent appear here." />
        ) : (
          <ul className="divide-y divide-line">
            {tasks.map((task) => (
              <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <Link href={`/agents/tasks/${task.id}`} className="min-w-0 font-medium hover:text-accent-strong">
                  {task.title}
                </Link>
                <span className="flex gap-2">
                  <PriorityTag priority={task.priority} />
                  <TaskStatusTag status={task.status} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="history-title">
          <CardHeader id="history-title" title="Execution history" description="Every run of this agent, with outcome and token use." />
          <RunHistory runs={runs} />
        </Card>
        <Card aria-labelledby="audit-title">
          <CardHeader id="audit-title" title="Change history" />
          <EventFeed events={events} />
        </Card>
      </div>
    </>
  );
}
