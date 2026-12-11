import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ObjectiveList } from "@/components/objectives/objective-list";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { ListSkeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { listObjectives } from "@/server/services/objectives";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Objectives",
  description: "Every objective across your projects.",
};

const FILTERS = [
  { value: "open", label: "Open" },
  { value: "completed", label: "Completed" },
  { value: "all", label: "All" },
] as const;
type Filter = (typeof FILTERS)[number]["value"];

export default function ObjectivesPage({ searchParams }: PageProps<"/objectives">) {
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Objectives"
        description="Everything you are working towards, across all projects — open work first, soonest deadlines at the top."
        actions={
          <Link href="/objectives/new" className={buttonStyles("primary")}>
            <Icon name="plus" className="size-4" />
            New objective
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton label="Loading objectives…" />}>
        <ObjectivesView searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ObjectivesView({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { status } = await searchParams;
  const filter: Filter = status === "completed" || status === "all" ? status : "open";

  const all = await listObjectives(await getWorkspaceContext());
  if (all.length === 0) {
    return (
      <EmptyState
        icon="target"
        title="No objectives yet"
        description="Objectives describe what you want to achieve, with a priority and an optional deadline. Each one belongs to a project."
      >
        <Link href="/objectives/new" className={buttonStyles("secondary")}>
          <Icon name="plus" className="size-4" />
          Create an objective
        </Link>
      </EmptyState>
    );
  }

  const counts = {
    open: all.filter((o) => o.status !== "completed").length,
    completed: all.filter((o) => o.status === "completed").length,
    all: all.length,
  };
  const visible =
    filter === "all"
      ? all
      : all.filter((o) => (filter === "completed" ? o.status === "completed" : o.status !== "completed"));

  return (
    <>
      <nav aria-label="Filter objectives" className="mb-5">
        <ul className="inline-flex rounded-xl bg-surface p-1 shadow-card ring-1 ring-inset ring-line">
          {FILTERS.map((item) => {
            const active = item.value === filter;
            return (
              <li key={item.value}>
                <Link
                  href={item.value === "open" ? "/objectives" : `/objectives?status=${item.value}`}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm transition-colors",
                    active
                      ? "bg-accent-soft font-semibold text-accent-strong"
                      : "text-ink-muted hover:text-ink",
                  )}
                >
                  {item.label}
                  <span className="text-xs tabular-nums opacity-70">{counts[item.value]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <Card aria-label={`${FILTERS.find((f) => f.value === filter)?.label} objectives`}>
        {visible.length ? (
          <ObjectiveList
            objectives={visible}
            showProject
            returnTo={filter === "open" ? "/objectives" : `/objectives?status=${filter}`}
          />
        ) : (
          <p className="py-8 text-center text-sm text-ink-subtle">
            {filter === "completed"
              ? "Nothing completed yet. Finished objectives will appear here."
              : "No open objectives — everything is complete."}
          </p>
        )}
      </Card>
    </>
  );
}
