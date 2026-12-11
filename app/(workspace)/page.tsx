import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { BudgetGauge } from "@/components/console/gauges";
import { LabIcon } from "@/components/console/lab-icon";
import { Meridian } from "@/components/console/meridian";
import { Icon, type IconName } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import { objectivePriorityLabels, objectiveStatusLabels } from "@/lib/domain/objectives";
import { formatCalendarDate, formatDateTime, pluralize } from "@/lib/format";
import { CURRENT_PHASE, roadmapPhases } from "@/lib/navigation";
import { getHomeFacts } from "@/server/services/console";
import { getAIConfiguration, getPolicySummary } from "@/server/services/intelligence";
import { getWorkspaceOverview } from "@/server/services/workspace";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Overview",
  description: "Your Evolution Engine workspace at a glance.",
};

/**
 * The Overview as the console's Home screen (Console 2050, rollout Stage 1):
 * the headline with the screen's one gold action, six destination tiles with
 * one real fact each, then Up next, Intelligence and the Roadmap. Every value
 * is read from the workspace; nothing here is a sample.
 */
export default function OverviewPage() {
  return (
    <div data-display="obsidian" className="flex flex-col gap-12">
      <header className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
        <p className="dna-eyebrow">Overview</p>
        <h1 className="font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory md:text-dna-3xl">
          Turn your objectives into real-world execution.
        </h1>
        <p className="max-w-xl text-dna-sm text-pretty text-dna-titanium">
          Projects, objectives and an agent workforce, under rules you set. Everything is saved on this machine.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link href="/projects/new" className="dna-btn dna-btn-primary">
            <Icon name="plus" className="size-4" />
            New project
          </Link>
          <Link href="/objectives" className="dna-btn dna-btn-secondary">
            View objectives
          </Link>
        </div>
      </header>

      <Suspense fallback={<HomeSkeleton />}>
        <HomeData />
      </Suspense>
    </div>
  );
}

/* ---------------- data ---------------- */

async function HomeData() {
  const ctx = await getWorkspaceContext();
  const [{ stats, upNext, today }, facts, configuration, policy] = await Promise.all([
    getWorkspaceOverview(ctx),
    getHomeFacts(ctx),
    getAIConfiguration(),
    getPolicySummary(),
  ]);
  const active = configuration.active;

  const destinations: Destination[] = [
    {
      label: "Evolution Lab",
      href: "/evolution-lab",
      icon: "lab",
      fact: active?.model ? `Ask or plan with ${active.model}` : "No AI provider set up yet",
      attention: !active,
    },
    {
      label: "Agents",
      href: "/agents",
      icon: "agents",
      fact: facts.agents.total === 0 ? "No agents yet" : `${pluralize(facts.agents.total, "agent")} · ${facts.agents.active} active`,
    },
    {
      label: "Projects",
      href: "/projects",
      icon: "projects",
      fact: stats.totalProjects === 0 ? "No projects yet" : `${stats.activeProjects} active · ${stats.totalProjects} in total`,
    },
    {
      label: "Objectives",
      href: "/objectives",
      icon: "target",
      fact:
        stats.openObjectives === 0
          ? stats.completedObjectives === 0
            ? "No objectives yet"
            : `${stats.completedObjectives} completed · none open`
          : `${stats.openObjectives} open · ${stats.overdueObjectives === 0 ? "none" : stats.overdueObjectives} overdue`,
      attention: stats.overdueObjectives > 0,
    },
    {
      label: "Activity",
      href: "/activity",
      icon: "activity",
      fact: facts.lastActivityAt ? `Last change ${formatDateTime(facts.lastActivityAt)}` : "No activity yet",
    },
    {
      label: "Settings",
      href: "/settings",
      icon: "settings",
      fact: active ? `${active.label} · limits enforced` : "AI provider not set up",
      attention: !active,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <section aria-labelledby="home-title" className="mb-8 flex flex-col gap-4">
        <h2 id="home-title" className="text-dna-sm font-semibold text-dna-ivory">
          Go to
        </h2>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
          {destinations.map((item) => (
            <li key={item.href}>
              <DestinationTile item={item} />
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 lg:grid-cols-[5fr_4fr]">
        <Panel titleId="up-next-title" title={upNext.length === 0 ? "Your workspace" : "Up next"}>
          {upNext.length === 0 ? (
            <GettingStarted isEmpty={stats.totalProjects === 0} />
          ) : (
            <>
              <ul className="flex flex-col divide-y divide-dna-line-faint">
                {upNext.map((objective) => {
                  const overdue = objective.deadline !== null && objective.deadline < today;
                  return (
                    <li key={objective.id} className="flex flex-col gap-1.5 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                      <span className="min-w-0">
                        <Link href={`/projects/${objective.projectId}`} className="block text-dna-sm text-dna-ivory hover:underline">
                          {objective.title}
                        </Link>
                        <span className="text-dna-xs text-dna-titanium">
                          {objective.projectName} · {objectiveStatusLabels[objective.status]}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 text-dna-xs">
                        <span className="text-dna-titanium uppercase tracking-[0.12em]">
                          <span className="sr-only">Priority: </span>
                          {objectivePriorityLabels[objective.priority]}
                        </span>
                        {objective.deadline ? (
                          <span className={cn("dna-figure", overdue ? "font-medium text-dna-amber" : "text-dna-ivory")}>
                            <span className="sr-only">Deadline: </span>
                            {formatCalendarDate(objective.deadline)}
                            {overdue ? " · Overdue" : ""}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <Link href="/objectives" className="flex w-fit items-center gap-2 text-dna-sm text-dna-titanium hover:text-dna-ivory hover:underline">
                All objectives
                <Icon name="arrowRight" className="size-4" />
              </Link>
            </>
          )}
        </Panel>

        <Panel titleId="intelligence-title" title="Intelligence">
          {active ? (
            <>
              <p className="flex items-center gap-2 text-dna-xs font-medium text-dna-ivory">
                <ReadyMark />
                Configured
              </p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-dna-xs">
                <dt className="text-dna-titanium">Provider</dt>
                <dd className="text-dna-ivory">{active.label}</dd>
                {active.model ? (
                  <>
                    <dt className="text-dna-titanium">Model</dt>
                    <dd className="dna-figure truncate text-dna-ivory">{active.model}</dd>
                  </>
                ) : null}
              </dl>
              <BudgetGauge used={policy.usage.tokens} limit={policy.usage.limit} />
              <Link href="/evolution-lab" className="dna-btn dna-btn-secondary w-fit">
                <LabIcon className="size-4" />
                Open Evolution Lab
              </Link>
            </>
          ) : (
            <>
              <p className="flex items-center gap-2 text-dna-xs font-medium text-dna-amber">
                <SetupMark />
                Needs setup
              </p>
              <p className="text-dna-sm text-dna-titanium">
                No AI provider is configured yet, so nothing here calls a model. Add one on the server to start using the Evolution Lab.
              </p>
              <Link href="/evolution-lab" className="dna-btn dna-btn-secondary w-fit">
                See setup steps
              </Link>
            </>
          )}
        </Panel>
      </div>

      <Panel titleId="roadmap-title" title="Roadmap">
        <ol className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
          {roadmapPhases.map((phase) => {
            const state = phase.id < CURRENT_PHASE ? "done" : phase.id === CURRENT_PHASE ? "current" : "later";
            return (
              <li key={phase.id} aria-current={state === "current" ? "step" : undefined} className="flex items-start gap-3">
                <span className="mt-1 flex w-3.5 justify-center">
                  {state === "done" ? (
                    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden className="text-dna-ivory">
                      <circle cx={6} cy={6} r={4.5} fill="currentColor" />
                    </svg>
                  ) : state === "current" ? (
                    <Meridian size={14} ticks={false} />
                  ) : (
                    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden className="text-dna-titanium-dim">
                      <circle cx={6} cy={6} r={4} fill="none" stroke="currentColor" strokeWidth={1.5} />
                    </svg>
                  )}
                </span>
                <span className="min-w-0">
                  <span className={cn("block text-dna-xs", state === "later" ? "text-dna-titanium" : "text-dna-ivory")}>
                    <span className="dna-figure">{phase.id}</span> · {phase.name}
                  </span>
                  <span className="text-dna-xs text-dna-titanium">
                    {state === "done" ? "Done" : state === "current" ? "Current phase" : "Later"}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </Panel>
    </div>
  );
}

/* ---------------- parts ---------------- */

type Destination = { label: string; href: string; icon: IconName; fact: string; attention?: boolean };

function DestinationTile({ item }: { item: Destination }) {
  return (
    <Link href={item.href} className="dna-surface-raised dna-tactile flex min-h-20 items-start sm:min-h-28 gap-4 rounded-dna-card p-5 hover:ring-1 hover:ring-dna-line-strong">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-dna-base text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
        {item.icon === "lab" ? <LabIcon className="size-5" /> : <Icon name={item.icon} className="size-5" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="text-dna-md font-semibold break-words text-dna-ivory">{item.label}</span>
        <span className={cn("text-dna-xs", item.attention ? "font-medium text-dna-amber" : "text-dna-titanium")}>{item.fact}</span>
      </span>
      <svg viewBox="0 0 16 16" aria-hidden data-chevron className="mt-2 size-4 shrink-0 text-dna-titanium">
        <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </Link>
  );
}

function Panel({ title, titleId, children }: { title: string; titleId: string; children: ReactNode }) {
  return (
    <section aria-labelledby={titleId} className="dna-surface-raised flex min-w-0 flex-col gap-4 rounded-dna-card p-6">
      <h2 id={titleId} className="text-dna-sm font-semibold text-dna-ivory">
        {title}
      </h2>
      {children}
    </section>
  );
}

const STEPS: { number: string; title: string; description: string; href: string }[] = [
  { number: "01", title: "Create a project", description: "Give your work a home: a name, a purpose and a status.", href: "/projects/new" },
  { number: "02", title: "Add objectives", description: "Break it into outcomes with priorities and deadlines.", href: "/objectives/new" },
  { number: "03", title: "Track progress", description: "Complete objectives and review every change in Activity.", href: "/activity" },
];

function GettingStarted({ isEmpty }: { isEmpty: boolean }) {
  return (
    <>
      <p className="text-dna-sm text-dna-titanium">{isEmpty ? "Three steps to get started." : "No open objectives — add the next one."}</p>
      <ol className="flex flex-col gap-2">
        {STEPS.map((step) => (
          <li key={step.number}>
            <Link href={step.href} className="dna-tactile flex items-start gap-4 rounded-dna-control bg-dna-base p-4 ring-1 ring-dna-line-faint ring-inset hover:ring-dna-line-strong">
              <span className="dna-figure pt-0.5 text-dna-sm text-dna-titanium">{step.number}</span>
              <span className="min-w-0">
                <span className="block text-dna-sm font-semibold text-dna-ivory">{step.title}</span>
                <span className="mt-1 block text-dna-xs text-dna-titanium">{step.description}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </>
  );
}

function ReadyMark() {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" aria-hidden className="text-dna-ivory">
      <circle cx={6} cy={6} r={4.5} fill="currentColor" />
    </svg>
  );
}

function SetupMark() {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" fill="none" aria-hidden className="text-dna-amber">
      <circle cx={6} cy={6} r={4.25} stroke="currentColor" strokeWidth={1.5} />
      <path d="M6 3.75v2.75" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
      <circle cx={6} cy={8.4} r={0.8} fill="currentColor" />
    </svg>
  );
}

/** Loading: the same layout as quiet, still blocks (no pulsing: motion only to communicate). */
function HomeSkeleton() {
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-12">
      <span className="sr-only">Loading workspace…</span>
      <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
        {[0, 1, 2, 3, 4, 5].map((key) => (
          <div key={key} className="dna-surface-raised min-h-20 rounded-dna-card sm:min-h-28" />
        ))}
      </div>
      <div className="dna-surface-raised h-48 rounded-dna-card" />
    </div>
  );
}
