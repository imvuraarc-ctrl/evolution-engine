import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ActionButton } from "@/components/agents/action-button";
import { AgentCard } from "@/components/agents/agent-card";
import { EventFeed } from "@/components/agents/event-feed";
import { RunHistory } from "@/components/agents/run-history";
import { CoordinationStatusTag } from "@/components/agents/tags";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { ROLE_DEFINITIONS } from "@/lib/domain/agents";
import { getHeadquarters } from "@/server/services/agents";
import { getWorkspaceContext } from "@/server/workspace-context";
import { installStarterTeamAction } from "./actions";

export const metadata: Metadata = {
  title: "Agent Headquarters",
  description: "Configure AI agents, assign them tasks and coordinate their work.",
};

export default function AgentHeadquartersPage() {
  return (
    <>
      <PageHeader
        eyebrow="Autonomous workforce"
        title="Agent Headquarters"
        description="Configure specialist AI agents, give them tasks and coordinate them on shared goals. Agents only produce written work, within limits you control, and only when you start them."
        actions={
          <>
            <Link href="/agents/tasks/new" className={buttonStyles("secondary")}>
              <Icon name="queue" className="size-4" />
              New task
            </Link>
            <Link href="/agents/new" className={buttonStyles("primary")}>
              <Icon name="plus" className="size-4" />
              New agent
            </Link>
          </>
        }
      />
      <Suspense fallback={<CardGridSkeleton />}>
        <Headquarters />
      </Suspense>
    </>
  );
}

async function Headquarters() {
  const hq = await getHeadquarters(await getWorkspaceContext());
  const active = hq.agents.filter((a) => a.status === "active").length;
  const stats = [
    { label: "Active agents", value: active, href: "/agents" },
    { label: "Queued", value: hq.taskCounts.queued, href: "/agents/tasks?status=queued" },
    { label: "Pending", value: hq.taskCounts.pending, href: "/agents/tasks?status=pending" },
    { label: "Completed", value: hq.taskCounts.completed, href: "/agents/tasks?status=completed" },
    { label: "Failed", value: hq.taskCounts.failed, href: "/agents/tasks?status=failed" },
  ];

  return (
    <>
      {!hq.aiConfigured ? (
        <div
          role="status"
          className="mb-6 flex items-start gap-3 rounded-card bg-warning-soft p-4 text-sm text-warning ring-1 ring-inset ring-warning/25"
        >
          <Icon name="plug" className="mt-0.5 size-4 shrink-0" />
          <p>
            No AI provider is configured. You can create agents, tasks and coordinations, but runs will fail with a
            configuration error until a provider key is set on the server.{" "}
            <Link href="/settings" className="font-medium underline">
              See AI providers
            </Link>
          </p>
        </div>
      ) : null}

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Workforce summary">
        {stats.map((stat) => (
          <li key={stat.label}>
            <Link
              href={stat.href}
              className="block rounded-card bg-surface p-4 shadow-card ring-1 ring-inset ring-line hover:ring-accent/30"
            >
              <span className="block text-2xl font-semibold tabular-nums">{stat.value}</span>
              <span className="text-xs text-ink-muted">{stat.label}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section aria-labelledby="directory-title" className="mt-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="directory-title" className="text-lg font-semibold tracking-tight">
              Agent directory
            </h2>
            <p className="text-sm text-ink-muted">
              {hq.agents.length} agent{hq.agents.length === 1 ? "" : "s"} · each has its own role, instructions and model.
            </p>
          </div>
          {hq.agents.length > 0 && hq.missingStarterRoles.length > 0 ? (
            <ActionButton action={installStarterTeamAction} pendingLabel="Adding…" title="Creates one editable agent per missing role">
              <Icon name="plus" className="size-4" />
              Add missing roles ({hq.missingStarterRoles.map((r) => ROLE_DEFINITIONS[r].label).join(", ")})
            </ActionButton>
          ) : null}
        </div>

        {hq.agents.length === 0 ? (
          <EmptyState
            icon="agents"
            title="No agents yet"
            description="Create your own agent, or start with a team of seven editable specialists: Coordinator, Architect, Researcher, Planner, Developer, Designer and Tester."
          >
            <ActionButton action={installStarterTeamAction} variant="secondary" size="md" pendingLabel="Creating team…">
              <Icon name="agents" className="size-4" />
              Create starter team
            </ActionButton>
            <Link href="/agents/new" className={buttonStyles("secondary")}>
              Create an agent
            </Link>
          </EmptyState>
        ) : (
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {hq.agents.map((agent) => (
              <li key={agent.id}>
                <AgentCard agent={agent} providerIssue={agent.providerIssue} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3" aria-labelledby="runs-title">
          <CardHeader
            id="runs-title"
            title="Execution history"
            description="The latest agent runs across the workspace."
            action={
              <Link href="/agents/tasks" data-ui="text-link" className="text-sm font-medium text-accent-strong hover:underline">
                All tasks
              </Link>
            }
          />
          <RunHistory runs={hq.recentRuns} />
        </Card>
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card aria-labelledby="coordination-title">
            <CardHeader
              id="coordination-title"
              title="Coordination"
              description="Shared goals worked on by several agents."
              action={
                <Link href="/agents/coordination/new" data-ui="text-link" className="text-sm font-medium text-accent-strong hover:underline">
                  New
                </Link>
              }
            />
            {hq.coordinations.length === 0 ? (
              <p className="text-sm text-ink-subtle">None yet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {hq.coordinations.map((c) => (
                  <li key={c.id} className="py-2.5 first:pt-0 last:pb-0">
                    <Link href={`/agents/coordination/${c.id}`} className="flex items-center justify-between gap-3 hover:text-accent-strong">
                      <span className="min-w-0 truncate text-sm font-medium">{c.title}</span>
                      <CoordinationStatusTag status={c.status} />
                    </Link>
                    <p className="text-xs text-ink-subtle tabular-nums">
                      {c.completedCount}/{c.taskCount} tasks completed
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card aria-labelledby="events-title">
            <CardHeader id="events-title" title="Recent changes" description="Audit trail of who changed what." />
            <EventFeed events={hq.events} />
          </Card>
        </div>
      </div>
    </>
  );
}
