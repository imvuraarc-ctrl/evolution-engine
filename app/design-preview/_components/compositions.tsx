import type { ReactNode } from "react";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/cn";
import type { AgentRole, AgentStatus } from "@/lib/domain/agents";
import { ROLE_DEFINITIONS } from "@/lib/domain/agents";
import { CURRENT_PHASE, roadmapPhases, workspaceNav } from "@/lib/navigation";
import { BudgetGauge, ContextBar, type ContextReading } from "@/components/console/gauges";
import {
  AgentIdentity,
  AgentStatusWord,
  CoordinationMark,
  CoordinationStatusWord,
  HealthMark,
  RunStatusLabel,
  TaskMark,
  type RunOutcome,
} from "./marks";
import { CompanionModule, type CompanionState } from "@/components/console/companion";
import { ConsoleEnvironment } from "@/components/console/environment";
import { GlowLayer } from "@/components/console/glow-layer";
import { LabIcon } from "@/components/console/lab-icon";
import { Meridian } from "@/components/console/meridian";

/**
 * Two realistic compositions with SAMPLE data. They are static pictures of
 * how Overview and Agents would look; buttons and links are inert, and
 * nothing here reads your workspace.
 */

/* ---------------- frame and shell ---------------- */

export type ShellVariant = "console" | "obsidian";

export function CompositionFrame({
  title,
  page,
  variant = "console",
  children,
}: {
  title: string;
  page: string;
  variant?: ShellVariant;
  children: ReactNode;
}) {
  return (
    <figure className="flex flex-col gap-3">
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="text-dna-md font-semibold text-dna-ivory">{title}</span>
        <span className="rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
          Sample data, not from your workspace
        </span>
        <span className="text-dna-xs text-dna-titanium">Static picture: links do nothing; the Companion opens and closes.</span>
      </figcaption>
      <div
        className={cn(
          "@container overflow-hidden",
          variant === "console" ? "rounded-dna-body ring-1 ring-dna-line-strong" : "dna-surface-base rounded-dna-overlay ring-1 ring-dna-line-faint",
        )}
        aria-label={`Sample composition of the ${page} page`}
        role="group"
      >
        {children}
      </div>
    </figure>
  );
}

function NavIcon({ icon, className }: { icon: (typeof workspaceNav)[number]["icon"]; className?: string }) {
  return icon === "lab" ? <LabIcon className={className} /> : <Icon name={icon} className={className} />;
}

function Shell({
  active,
  variant = "console",
  companion,
  children,
}: {
  active: string;
  variant?: ShellVariant;
  companion: CompanionState;
  children: ReactNode;
}) {
  if (variant === "obsidian") return <ObsidianShell active={active}>{children}</ObsidianShell>;
  return (
    <div className="dna-ceramic-body relative isolate flex min-h-[40rem] flex-col @4xl:flex-row">
      {/* The environment behind the console, and (sample) glow while the sample has a run in progress. */}
      <ConsoleEnvironment position="absolute" />
      <GlowLayer on={Boolean(companion.running)} position="absolute" />
      {/* Narrow: the body's top edge, with Menu (the familiar pattern) and the Companion folded into one line. */}
      <div className="dna-frame-bar flex flex-col gap-3 px-4 pt-4 pb-3 @4xl:hidden">
        <div className="flex items-center justify-between">
          <span className="flex items-center gap-2 text-dna-sm font-semibold text-dna-on-ceramic">
            <Meridian size={20} ringTone="graphite" node="graphite" />
            Evolution Engine
          </span>
          <span className="dna-btn dna-btn-ceramic min-h-9 px-3 text-dna-xs">
            <Icon name="menu" className="size-4" />
            Menu
          </span>
        </div>
        <CompanionModule state={companion} compact sample />
      </div>

      {/* Wide: the ceramic rail, same seven destinations and order, labels visible. */}
      <nav aria-label="Sample navigation" className="dna-frame-rail hidden w-60 shrink-0 flex-col gap-8 px-4 py-6 @4xl:flex">
        <span className="flex items-center gap-3 px-2">
          <Meridian size={28} ringTone="graphite" node="graphite" tickTone="steel" />
          <span className="flex flex-col leading-tight">
            <span className="text-dna-sm font-semibold tracking-tight text-dna-on-ceramic">Evolution</span>
            <span className="text-[0.64rem] font-semibold tracking-[0.3em] text-dna-titanium-on-ceramic">ENGINE</span>
          </span>
        </span>
        <ul className="flex flex-col gap-1">
          {workspaceNav.map((item) => {
            const isActive = item.label === active;
            return (
              <li key={item.href}>
                <span
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-dna-control px-2 py-2 text-dna-sm",
                    isActive
                      ? "bg-dna-ceramic-pressed font-medium text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18),inset_-1px_-1px_0_rgb(255_255_255/0.6)]"
                      : "text-dna-titanium-on-ceramic",
                  )}
                >
                  <span className="flex w-3.5 justify-center">
                    {isActive ? <Meridian size={14} ticks={false} ringTone="graphite" node="graphite" /> : null}
                  </span>
                  <NavIcon icon={item.icon} className="size-[18px]" />
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col gap-4">
          <span className="px-2 text-dna-xs text-dna-titanium-on-ceramic">
            Phase <span className="dna-figure text-dna-on-ceramic">{CURRENT_PHASE}</span> of{" "}
            <span className="dna-figure">{roadmapPhases.length - 1}</span>: Agent workforce
          </span>
          <CompanionModule state={companion} sample />
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="dna-frame-bar hidden items-center justify-between gap-4 px-6 py-4 text-dna-xs @4xl:flex @4xl:pr-10 @4xl:pl-4">
          <span className="text-dna-titanium-on-ceramic">
            Your workspace · <span className="font-medium text-dna-on-ceramic">Personal workspace</span>
          </span>
          <span className="text-dna-titanium-on-ceramic">Guest · sign-in arrives in Phase 4</span>
        </div>
        {/* The display: obsidian, set into the ceramic body. */}
        <div className="dna-display mx-3 mb-3 flex-1 px-5 py-8 @4xl:mr-4 @4xl:mb-4 @4xl:ml-0 @4xl:px-10 @4xl:py-12">{children}</div>
      </div>
    </div>
  );
}

/** v2 "The Instrument": the whole frame in obsidian (kept as the comparison). */
function ObsidianShell({ active, children }: { active: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[40rem] flex-col @4xl:flex-row">
      <div className="flex items-center justify-between border-b border-dna-line-faint px-4 py-3 @4xl:hidden">
        <span className="flex items-center gap-2 text-dna-sm font-semibold text-dna-ivory">
          <Meridian size={20} />
          Evolution Engine
        </span>
        <span className="dna-btn dna-btn-secondary min-h-9 px-3 text-dna-xs">
          <Icon name="menu" className="size-4" />
          Menu
        </span>
      </div>
      <nav aria-label="Sample navigation (v2)" className="dna-surface-raised hidden w-60 shrink-0 flex-col gap-8 rounded-none border-y-0 border-l-0 px-4 py-6 @4xl:flex">
        <span className="flex items-center gap-3 px-2">
          <Meridian size={28} />
          <span className="flex flex-col leading-tight">
            <span className="text-dna-sm font-semibold tracking-tight text-dna-ivory">Evolution</span>
            <span className="text-[0.64rem] font-semibold tracking-[0.3em] text-dna-titanium">ENGINE</span>
          </span>
        </span>
        <ul className="flex flex-col gap-1">
          {workspaceNav.map((item) => {
            const isActive = item.label === active;
            return (
              <li key={item.href}>
                <span
                  aria-current={isActive ? "page" : undefined}
                  className={cn("flex items-center gap-3 rounded-dna-control px-2 py-2 text-dna-sm", isActive ? "font-medium text-dna-ivory" : "text-dna-titanium")}
                >
                  <span className="flex w-3.5 justify-center">{isActive ? <Meridian size={14} ticks={false} /> : null}</span>
                  <NavIcon icon={item.icon} className="size-[18px]" />
                  {item.label}
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col gap-2 px-2">
          <span className="dna-eyebrow">Roadmap</span>
          <span className="text-dna-xs text-dna-titanium">
            Phase <span className="dna-figure text-dna-ivory">{CURRENT_PHASE}</span> of{" "}
            <span className="dna-figure">{roadmapPhases.length - 1}</span>: Agent workforce
          </span>
        </div>
      </nav>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-4 border-b border-dna-line-faint px-6 py-3 text-dna-xs @4xl:px-10">
          <span className="text-dna-titanium">
            Your workspace · <span className="text-dna-ivory">Personal workspace</span>
          </span>
          <span className="text-dna-titanium">Guest · sign-in arrives in Phase 4</span>
        </div>
        <div className="px-6 py-8 @4xl:px-10 @4xl:py-12">{children}</div>
      </div>
    </div>
  );
}

function Card({ children, className, title }: { children: ReactNode; className?: string; title?: string }) {
  return (
    <section className={cn("dna-surface-raised flex min-w-0 flex-col gap-4 rounded-dna-card p-6", className)}>
      {title ? <h3 className="text-dna-sm font-semibold text-dna-ivory">{title}</h3> : null}
      {children}
    </section>
  );
}

/* ---------------- Overview ---------------- */

const IDLE_COMPANION: CompanionState = {
  running: null,
  context: { input: 2_310, window: 8_192 },
  budget: { used: 21_141, limit: 300_000 },
  model: { name: "qwen2.5:3b", reachable: true },
};

const WORKING_COMPANION: CompanionState = { ...IDLE_COMPANION, running: { agent: "Researcher", elapsed: "00:14" } };

/** Destinations for the Home band: the real pages, each with one real fact. */
const HOME: { label: string; icon: (typeof workspaceNav)[number]["icon"]; fact: string; attention?: boolean }[] = [
  { label: "Evolution Lab", icon: "lab", fact: "Ask or plan with qwen2.5:3b" },
  { label: "Agents", icon: "agents", fact: "4 agents · 3 active" },
  { label: "Projects", icon: "projects", fact: "3 active · 4 in total" },
  { label: "Objectives", icon: "target", fact: "7 open · 1 overdue", attention: true },
  { label: "Activity", icon: "activity", fact: "Last change at 10:42" },
  { label: "Settings", icon: "settings", fact: "Local model · ready" },
];

export function OverviewComposition({ variant = "console" }: { variant?: ShellVariant }) {
  const tiles = [
    { label: "Active projects", value: "3", note: "4 in total", attention: false },
    { label: "Open objectives", value: "7", note: "1 overdue", attention: true },
    { label: "Completed objectives", value: "12", note: "Across all projects", attention: false },
  ];
  const upNext = [
    { title: "Find the first 50 subscribers", project: "Community newsletter", priority: "HIGH", due: "Dec 18" },
    { title: "Choose a venue for the spring meetup", project: "Neighbourhood events", priority: "MEDIUM", due: "Jan 09" },
    { title: "Write the volunteer handbook", project: "Neighbourhood events", priority: "LOW", due: "—" },
  ];

  return (
    <Shell active="Overview" variant={variant} companion={IDLE_COMPANION}>
      <header className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center">
        <p className="dna-eyebrow">Overview</p>
        <h2 className="font-dna-serif text-dna-2xl font-medium text-balance text-dna-ivory @4xl:text-dna-3xl">
          Turn your objectives into real-world execution.
        </h2>
        <p className="max-w-xl text-dna-sm text-dna-titanium">
          Projects, objectives and an agent workforce, under rules you set. Everything is saved on this machine.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <span className="dna-btn dna-btn-primary">
            <Icon name="plus" className="size-4" />
            New project
          </span>
          <span className="dna-btn dna-btn-secondary">View objectives</span>
        </div>
      </header>

      {variant === "console" ? (
        <section aria-labelledby="home-band" className="mt-12 flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="home-band" className="text-dna-sm font-semibold text-dna-ivory">
              Go to
            </h3>
            <span className="rounded-dna-tag px-2 py-0.5 text-dna-xs font-medium text-dna-amber ring-1 ring-dna-amber/60 ring-inset">
              Needs owner approval
            </span>
            <span className="text-dna-xs text-dna-titanium">Replaces the three statistics tiles; the same facts move onto the tiles.</span>
          </div>
          <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,17rem),1fr))] gap-3">
            {HOME.map((item) => (
              <li key={item.label}>
                <span className="dna-surface-raised dna-tactile flex min-h-28 items-start gap-4 rounded-dna-card p-5">
                  <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-dna-base text-dna-ivory ring-1 ring-dna-line-strong ring-inset">
                    <NavIcon icon={item.icon} className="size-5" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-dna-md font-semibold break-words text-dna-ivory">{item.label}</span>
                    <span className={cn("text-dna-xs", item.attention ? "font-medium text-dna-amber" : "text-dna-titanium")}>
                      {item.fact}
                    </span>
                  </span>
                  <svg viewBox="0 0 16 16" aria-hidden data-chevron className="mt-2 size-4 shrink-0 text-dna-titanium">
                    <path d="M6 3.5L10.5 8 6 12.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <ul className="mt-12 grid gap-4 @2xl:grid-cols-3" aria-label="Workspace statistics (sample)">
          {tiles.map((tile) => (
            <li key={tile.label} className="dna-surface-raised flex flex-col gap-3 rounded-dna-card p-6">
              <span className="text-dna-xs text-dna-titanium">{tile.label}</span>
              <span className="dna-figure text-dna-xl text-dna-ivory">{tile.value}</span>
              <span className={cn("text-dna-xs", tile.attention ? "font-medium text-dna-amber" : "text-dna-titanium")}>{tile.note}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mt-4 grid gap-4 @4xl:grid-cols-[5fr_4fr]">
        <Card title="Up next">
          <ul className="flex flex-col divide-y divide-dna-line-faint">
            {upNext.map((o) => (
              <li key={o.title} className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 @xl:flex-row @xl:items-center @xl:justify-between @xl:gap-4">
                <span className="min-w-0">
                  <span className="block text-dna-sm text-dna-ivory">{o.title}</span>
                  <span className="text-dna-xs text-dna-titanium">{o.project}</span>
                </span>
                <span className="flex shrink-0 items-center gap-4 text-dna-xs">
                  <span className="dna-figure text-dna-titanium">{o.priority}</span>
                  <span className="dna-figure text-dna-ivory">{o.due}</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
        <Card title="Intelligence">
          <p className="flex items-center gap-2 text-dna-xs font-medium text-dna-ivory">
            <HealthMark state="ready" />
            Ready
          </p>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-dna-xs">
            <dt className="text-dna-titanium">Provider</dt>
            <dd className="text-dna-ivory">Local model</dd>
            <dt className="text-dna-titanium">Model</dt>
            <dd className="dna-figure truncate text-dna-ivory">qwen2.5:3b</dd>
            <dt className="text-dna-titanium">Context</dt>
            <dd className="dna-figure text-dna-ivory">8,192 tokens</dd>
          </dl>
          <BudgetGauge used={21_141} limit={300_000} />
          <span className="dna-btn dna-btn-secondary w-fit">
            <LabIcon className="size-4" />
            Open Evolution Lab
          </span>
        </Card>
      </div>

      <Card className="mt-4" title="Roadmap">
        <ol className="grid grid-cols-2 gap-x-6 gap-y-3 @2xl:grid-cols-4">
          {roadmapPhases.map((phase) => {
            const state = phase.id < CURRENT_PHASE ? "done" : phase.id === CURRENT_PHASE ? "current" : "later";
            return (
              <li key={phase.id} className="flex items-start gap-3">
                <span className="mt-1 flex">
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
                  <span className="text-dna-xs text-dna-titanium-dim">
                    {state === "done" ? "Done" : state === "current" ? "Current phase" : "Later"}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      </Card>
    </Shell>
  );
}

/* ---------------- Agents ---------------- */

type SampleAgent = { name: string; role: AgentRole; status: AgentStatus; running?: boolean; open: number; done: number; model: string };

const AGENTS: SampleAgent[] = [
  { name: "Coordinator", role: "coordinator", status: "active", open: 0, done: 4, model: "qwen2.5:3b" },
  { name: "Researcher", role: "researcher", status: "active", running: true, open: 2, done: 6, model: "qwen2.5:3b" },
  { name: "Planner", role: "planner", status: "active", open: 1, done: 5, model: "qwen2.5:3b" },
  { name: "Tester", role: "tester", status: "inactive", open: 0, done: 3, model: "qwen2.5:3b" },
];

type SampleRun = { outcome: RunOutcome; what: string; agent: string; time: string; tokens: string; context: ContextReading; note?: string };

const RUNS: SampleRun[] = [
  { outcome: "running", what: "Compare newsletter tools", agent: "Researcher", time: "00:14", tokens: "—", context: { window: 8192, input: 2_310, reply: 1_024 } },
  { outcome: "succeeded", what: "Outline the first issue", agent: "Planner", time: "9.8 s", tokens: "1,204 / 388", context: { window: 8192, input: 1_204, reply: 1_024 } },
  {
    outcome: "succeeded",
    what: "Coordination report",
    agent: "Coordinator",
    time: "14.2 s",
    tokens: "5,980 / 702",
    context: { window: 8192, input: 5_980, reply: 1_536, shortened: true },
  },
  {
    outcome: "interrupted",
    what: "Draft a welcome email",
    agent: "Planner",
    time: "7 min",
    tokens: "—",
    context: { window: 8192, input: 980, reply: 1_024 },
    note: "The run took longer than allowed. You can retry it.",
  },
];

export function AgentsComposition() {
  const counters = [
    { label: "Active agents", value: "3" },
    { label: "Queued", value: "2" },
    { label: "Pending", value: "1" },
    { label: "Completed", value: "18" },
    { label: "Failed", value: "1", error: true },
  ];

  return (
    <Shell active="Agents" companion={WORKING_COMPANION}>
      <div className="mb-8 flex w-fit gap-1 rounded-dna-control p-1 ring-1 ring-dna-line-faint ring-inset">
        {["Headquarters", "Tasks", "Coordination"].map((tab, i) => (
          <span
            key={tab}
            aria-current={i === 0 ? "page" : undefined}
            className={cn("rounded-[6px] px-3 py-1.5 text-dna-xs", i === 0 ? "bg-dna-overlay font-medium text-dna-ivory" : "text-dna-titanium")}
          >
            {tab}
          </span>
        ))}
      </div>

      <header className="flex flex-col gap-5 @2xl:flex-row @2xl:items-end @2xl:justify-between">
        <div className="flex max-w-2xl flex-col gap-3">
          <p className="dna-eyebrow">Agents</p>
          <h2 className="font-dna-serif text-dna-xl font-medium text-dna-ivory @4xl:text-dna-2xl">Agent Headquarters</h2>
          <p className="text-dna-sm text-dna-titanium">Your agents, their work and every run, in one place. Nothing runs until you start it.</p>
        </div>
        <span className="dna-btn dna-btn-primary w-fit shrink-0">
          <Icon name="plus" className="size-4" />
          Create agent
        </span>
      </header>

      <ul className="mt-8 grid grid-cols-2 gap-3 @2xl:grid-cols-5" aria-label="Workforce summary (sample)">
        {counters.map((c) => (
          <li key={c.label} className="flex flex-col gap-1 rounded-dna-control px-4 py-3 ring-1 ring-dna-line-faint ring-inset">
            <span className="flex items-center gap-2 text-dna-xs text-dna-titanium">
              {c.error ? <TaskMark status="failed" /> : null}
              {c.label}
            </span>
            <span className={cn("dna-figure text-dna-md", c.error ? "text-dna-oxide" : "text-dna-ivory")}>{c.value}</span>
          </li>
        ))}
      </ul>

      <ul className="mt-6 grid gap-4 @2xl:grid-cols-2 @6xl:grid-cols-4" aria-label="Agents (sample)">
        {AGENTS.map((agent) => (
          <li key={agent.name} className="dna-surface-raised flex flex-col gap-4 rounded-dna-card p-5">
            <div className="flex items-start justify-between gap-3">
              <AgentIdentity role={agent.role} status={agent.status} running={agent.running} />
              <span className="flex flex-col items-end gap-1">
                <span className="text-dna-xs text-dna-titanium">{ROLE_DEFINITIONS[agent.role].label}</span>
                <AgentStatusWord status={agent.status} running={agent.running} />
              </span>
            </div>
            <span className="text-dna-md font-semibold text-dna-ivory">{agent.name}</span>
            <dl className="mt-auto grid grid-cols-2 gap-2 text-dna-xs">
              <div>
                <dt className="text-dna-titanium">Open tasks</dt>
                <dd className="dna-figure text-dna-ivory">{agent.open}</dd>
              </div>
              <div>
                <dt className="text-dna-titanium">Completed</dt>
                <dd className="dna-figure text-dna-ivory">{agent.done}</dd>
              </div>
              <dd className="dna-figure col-span-2 truncate text-dna-titanium">{agent.model}</dd>
            </dl>
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-4 @4xl:grid-cols-[5fr_4fr]">
        <Card title="Execution history">
          <ul className="flex flex-col divide-y divide-dna-line-faint">
            {RUNS.map((run) => (
              <li key={run.what} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <RunStatusLabel outcome={run.outcome} />
                  <span className="min-w-0 text-dna-sm text-dna-ivory">{run.what}</span>
                  <span className="text-dna-xs text-dna-titanium">{run.agent}</span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-dna-xs">
                  <span className="dna-figure text-dna-titanium">
                    {run.outcome === "running" ? "elapsed " : ""}
                    <span className="text-dna-ivory">{run.time}</span>
                  </span>
                  <span className="dna-figure text-dna-titanium">tokens {run.tokens}</span>
                  <ContextBar reading={run.context} />
                </div>
                {run.note ? <p className="text-dna-xs text-dna-oxide">{run.note}</p> : null}
              </li>
            ))}
          </ul>
        </Card>
        <div className="flex min-w-0 flex-col gap-4">
          <Card title="Coordination">
            <div className="flex items-center gap-4">
              <CoordinationMark status="proposed" tasks={["pending", "pending", "pending"]} />
              <span className="flex min-w-0 flex-col gap-1">
                <span className="text-dna-sm text-dna-ivory">Newsletter launch</span>
                <CoordinationStatusWord status="proposed" />
                <span className="text-dna-xs text-dna-titanium">3 proposed tasks: review them on the coordination page.</span>
              </span>
            </div>
          </Card>
          <Card title="Recent changes">
            <ul className="flex flex-col gap-3 text-dna-xs">
              {[
                { who: "You", what: "Created the task “Compare newsletter tools”", when: "10:42" },
                { who: "Coordinator", what: "Proposed 3 tasks for “Newsletter launch” (awaiting approval)", when: "10:40" },
                { who: "You", what: "Started the coordination “Newsletter launch”", when: "10:39" },
              ].map((event) => (
                <li key={event.what} className="flex gap-3">
                  <span
                    className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", event.who === "You" ? "bg-dna-gold" : "bg-dna-titanium")}
                    aria-hidden
                  />
                  <span className="min-w-0">
                    <span className="block text-dna-ivory">{event.what}</span>
                    <span className="text-dna-titanium">
                      {event.who} · <span className="dna-figure">{event.when}</span>
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </Shell>
  );
}
