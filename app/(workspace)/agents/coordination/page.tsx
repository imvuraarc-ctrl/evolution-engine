import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CoordinationStatusTag } from "@/components/agents/tags";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { ListSkeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { listCoordinations } from "@/server/services/coordination";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Coordination",
  description: "Shared goals broken down by a coordinator agent and worked on by specialists.",
};

const steps = [
  { title: "Propose", text: "A coordinator agent breaks the goal into tasks with dependencies, up to the limit you choose (1–8)." },
  { title: "Approve", text: "You review assignments and approve. Nothing runs before that." },
  { title: "Run", text: "You run ready tasks in batches of up to 3; results flow to dependent tasks." },
  { title: "Report", text: "The coordinator consolidates results and lists incomplete work." },
];

export default function CoordinationPage() {
  return (
    <>
      <PageHeader
        title="Coordination"
        description="Work on a shared goal with several agents, under your supervision at every step."
        actions={
          <Link href="/agents/coordination/new" className={buttonStyles("primary")}>
            <Icon name="plus" className="size-4" />
            New coordination
          </Link>
        }
      />
      <ol className="mb-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {steps.map((step, index) => (
          <li key={step.title} className="rounded-card bg-surface p-4 shadow-card ring-1 ring-inset ring-line">
            <p className="text-xs font-semibold text-accent tabular-nums">Step {index + 1}</p>
            <p className="mt-1 text-sm font-semibold">{step.title}</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{step.text}</p>
          </li>
        ))}
      </ol>
      <Suspense fallback={<ListSkeleton />}>
        <CoordinationList />
      </Suspense>
    </>
  );
}

async function CoordinationList() {
  const list = await listCoordinations(await getWorkspaceContext());
  if (list.length === 0) {
    return (
      <EmptyState
        icon="agents"
        title="No coordinations yet"
        description="Start one with a shared goal. You need an active agent with the Coordinator role."
      >
        <Link href="/agents/coordination/new" className={buttonStyles("secondary")}>
          New coordination
        </Link>
      </EmptyState>
    );
  }
  return (
    <Card className="p-0">
      <ul className="divide-y divide-line">
        {list.map((c) => (
          <li key={c.id}>
            <Link href={`/agents/coordination/${c.id}`} className="flex flex-col gap-2 p-4 hover:bg-surface-tint sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="font-medium break-words">{c.title}</p>
                <p className="mt-0.5 line-clamp-1 text-xs text-ink-subtle">
                  {c.coordinatorName ?? "No coordinator"} · {c.completedCount}/{c.taskCount} tasks completed
                  {c.failedCount ? ` · ${c.failedCount} failed` : ""} · updated {formatDateTime(c.updatedAt)}
                </p>
              </div>
              <CoordinationStatusTag status={c.status} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
