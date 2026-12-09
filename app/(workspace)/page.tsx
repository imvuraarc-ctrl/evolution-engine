import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/ui/status-badge";
import { ObjectiveStatusTag, PriorityTag, Tag } from "@/components/ui/tag";
import { formatCalendarDate } from "@/lib/format";
import { CURRENT_PHASE, roadmapPhases } from "@/lib/navigation";
import { getAIConfiguration } from "@/server/services/intelligence";
import { getWorkspaceOverview } from "@/server/services/workspace";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Overview",
  description: "Your Evolution Engine workspace at a glance.",
};

const steps: { number: string; title: string; description: string; href: string; icon: IconName }[] = [
  {
    number: "01",
    title: "Create a project",
    description: "Give your work a home: a name, a purpose and a status.",
    href: "/projects/new",
    icon: "projects",
  },
  {
    number: "02",
    title: "Add objectives",
    description: "Break it into outcomes with priorities and deadlines.",
    href: "/objectives/new",
    icon: "target",
  },
  {
    number: "03",
    title: "Track progress",
    description: "Complete objectives and review every change in Activity.",
    href: "/activity",
    icon: "activity",
  },
];

export default function OverviewPage() {
  const phase = roadmapPhases[CURRENT_PHASE];
  const nextPhase = roadmapPhases[CURRENT_PHASE + 1];

  return (
    <>
      <section aria-labelledby="overview-title" className="mb-10 md:mb-12">
        <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-accent">
          The next version begins here
        </p>
        <h1
          id="overview-title"
          className="max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-balance md:text-5xl"
        >
          Turn your objectives into
          <span className="text-accent"> real-world execution.</span>
        </h1>
        <p className="mt-5 max-w-xl leading-relaxed text-ink-muted text-pretty">
          Evolution Engine is your intelligent workspace. Organize projects and objectives, then ask the
          Evolution Lab about them or have it propose plans you approve. In later phases, connected
          apps and AI agent teams will help execute and evaluate the work — within limits you control.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/projects/new" className={buttonStyles("primary")}>
            <Icon name="plus" className="size-4" />
            New project
          </Link>
          <Link href="/objectives" className={buttonStyles("secondary")}>
            View objectives
          </Link>
        </div>
      </section>

      <Suspense fallback={<StatsSkeleton />}>
        <WorkspaceData />
      </Suspense>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card tone="night" aria-labelledby="ai-card-title" className="relative overflow-hidden lg:col-span-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-accent/30 blur-3xl"
          />
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-glow">
            EVOLUTION ENGINE AI
          </p>
          <h2 id="ai-card-title" className="mt-6 text-2xl font-semibold leading-snug">
            What would you like to accomplish?
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-white/75">
            Your objectives are the starting point. Execution you can trust is the destination.
          </p>
          <div className="mt-8 rounded-xl border border-white/10 bg-white/10 p-4">
            <Suspense fallback={<p className="text-sm text-white/60">Checking AI provider…</p>}>
              <AIStatus />
            </Suspense>
            <div
              className="mt-4 h-1 overflow-hidden rounded-full bg-white/20"
              role="progressbar"
              aria-label="Roadmap progress"
              aria-valuemin={0}
              aria-valuemax={roadmapPhases.length}
              aria-valuenow={CURRENT_PHASE + 1}
            >
              <div
                className="h-full rounded-full bg-accent-glow"
                style={{ width: `${((CURRENT_PHASE + 1) / roadmapPhases.length) * 100}%` }}
              />
            </div>
            <p className="mt-3 text-xs text-accent-glow">
              {phase.name} phase · next: {nextPhase.name}
            </p>
          </div>
        </Card>

        <Card className="lg:col-span-2" aria-labelledby="roadmap-title">
          <CardHeader
            id="roadmap-title"
            title="Roadmap"
            description="Each capability is delivered behind security, permission and budget controls."
          />
          <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {roadmapPhases.map((item) => {
              const done = item.id < CURRENT_PHASE;
              const current = item.id === CURRENT_PHASE;
              return (
                <li
                  key={item.id}
                  aria-current={current ? "step" : undefined}
                  className={
                    current
                      ? "rounded-xl bg-accent-soft p-4 ring-1 ring-inset ring-accent/20"
                      : "rounded-xl bg-surface-tint p-4"
                  }
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold whitespace-nowrap text-accent tabular-nums">
                      Phase {item.id} · {item.name}
                    </span>
                    {current ? (
                      <StatusBadge status="preview" label="In progress" />
                    ) : done ? (
                      <StatusBadge status="available" label="Done" />
                    ) : null}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">{item.summary}</p>
                </li>
              );
            })}
          </ol>
        </Card>
      </div>
    </>
  );
}

async function WorkspaceData() {
  const { stats, upNext, today } = await getWorkspaceOverview(await getWorkspaceContext());
  const isEmpty = stats.totalProjects === 0;

  const tiles = [
    {
      label: "Active projects",
      value: stats.activeProjects,
      note: isEmpty ? "Create your first project" : `${stats.totalProjects} in total`,
      href: "/projects",
    },
    {
      label: "Open objectives",
      value: stats.openObjectives,
      note: stats.overdueObjectives ? `${stats.overdueObjectives} overdue` : "None overdue",
      href: "/objectives",
      warn: stats.overdueObjectives > 0,
    },
    {
      label: "Completed objectives",
      value: stats.completedObjectives,
      note: "Across all projects",
      href: "/objectives?status=completed",
    },
  ];

  return (
    <>
      <section aria-label="Workspace statistics" className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {tiles.map((tile) => (
          <Link
            key={tile.label}
            href={tile.href}
            className="group rounded-2xl bg-surface p-6 shadow-card ring-1 ring-inset ring-line transition-shadow hover:shadow-raised hover:ring-accent/25"
          >
            <h2 className="flex items-center justify-between text-sm text-ink-subtle">
              {tile.label}
              <Icon
                name="arrowRight"
                className="size-4 opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-accent"
              />
            </h2>
            <p className="mt-4 text-3xl font-semibold tabular-nums">{tile.value}</p>
            <p className={tile.warn ? "mt-2 text-xs font-medium text-danger" : "mt-2 text-xs text-ink-subtle"}>
              {tile.note}
            </p>
          </Link>
        ))}
      </section>

      <Card className="mt-6" aria-labelledby="workspace-title">
        {upNext.length === 0 ? (
          <>
            <CardHeader
              id="workspace-title"
              title="Your workspace"
              description={isEmpty ? "Three steps to get started." : "No open objectives — add the next one."}
              action={
                <span className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                  Get started
                </span>
              }
            />
            <ol className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {steps.map((step) => (
                <li key={step.number}>
                  <Link
                    href={step.href}
                    className="group flex h-full items-start gap-4 rounded-xl bg-surface-tint p-4 ring-1 ring-inset ring-transparent transition-colors duration-150 hover:bg-accent-soft hover:ring-accent/15"
                  >
                    <span className="pt-0.5 text-sm font-semibold text-accent tabular-nums">{step.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold text-ink">{step.title}</span>
                      <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                        {step.description}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </>
        ) : (
          <>
            <CardHeader
              id="workspace-title"
              title="Up next"
              description="Your most pressing open objectives."
              action={
                <Link href="/objectives" className={buttonStyles("ghost", "sm")}>
                  All objectives
                  <Icon name="arrowRight" className="size-4" />
                </Link>
              }
            />
            <ul className="divide-y divide-line">
              {upNext.map((objective) => {
                const overdue = objective.deadline !== null && objective.deadline < today;
                return (
                  <li key={objective.id} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <Link
                        href={`/projects/${objective.projectId}`}
                        className="text-sm font-semibold text-ink hover:text-accent-strong"
                      >
                        {objective.title}
                      </Link>
                      <p className="text-xs text-ink-subtle">{objective.projectName}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <ObjectiveStatusTag status={objective.status} />
                      <PriorityTag priority={objective.priority} />
                      {objective.deadline ? (
                        <Tag tone={overdue ? "danger" : "neutral"}>
                          <span className="sr-only">Deadline: </span>
                          {formatCalendarDate(objective.deadline)}
                          {overdue ? " · Overdue" : ""}
                        </Tag>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>
    </>
  );
}

function StatsSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading workspace…</span>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className="space-y-4 rounded-2xl bg-surface p-6 ring-1 ring-inset ring-line">
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-8 w-12" />
            <Skeleton className="h-3 w-2/3" />
          </div>
        ))}
      </div>
      <Skeleton className="mt-6 h-48 w-full rounded-2xl" />
    </div>
  );
}

async function AIStatus() {
  const { active } = await getAIConfiguration();
  return active ? (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-white/80">
        Connected to {active.label} (<span className="font-mono text-xs">{active.model}</span>). Ask about
        your workspace or propose a plan.
      </p>
      <Link href="/evolution-lab" className={buttonStyles("primary", "sm", "w-fit")}>
        <Icon name="lab" className="size-4" />
        Open Evolution Lab
      </Link>
    </div>
  ) : (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-white/80">
        No AI provider is configured yet, so nothing here calls a model. Add an API key on the server
        to start using the Evolution Lab.
      </p>
      <Link href="/evolution-lab" className="w-fit text-sm font-medium text-accent-glow hover:underline">
        See setup steps →
      </Link>
    </div>
  );
}
