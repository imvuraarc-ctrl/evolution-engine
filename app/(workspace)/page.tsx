import type { Metadata } from "next";
import Link from "next/link";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { StatusBadge } from "@/components/ui/status-badge";
import { CURRENT_PHASE, roadmapPhases } from "@/lib/navigation";

export const metadata: Metadata = {
  title: "Overview",
  description: "Your Evolution Engine workspace at a glance.",
};

// Honest numbers: nothing exists yet, so every count is zero.
const stats = [
  { label: "Active objectives", value: "0", note: "Objectives arrive with Phase 2" },
  { label: "Agent runs", value: "0", note: "Agent teams arrive with Phase 3" },
  { label: "Connected apps", value: "0", note: "Integrations are planned" },
];

const steps: { number: string; title: string; description: string; href: string; icon: IconName }[] = [
  {
    number: "01",
    title: "Describe an objective",
    description: "Explore how conversational creation will turn intent into a plan.",
    href: "/evolution-lab",
    icon: "lab",
  },
  {
    number: "02",
    title: "Organize your projects",
    description: "See how objectives, systems and outcomes will be grouped.",
    href: "/projects",
    icon: "projects",
  },
  {
    number: "03",
    title: "Set your boundaries",
    description: "Review the autonomy, approval and budget controls you will own.",
    href: "/settings",
    icon: "shield",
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
          Evolution Engine is your intelligent workspace. Describe what you want to achieve, and —
          within limits you control — connected apps and AI agent teams will plan, execute, evaluate
          and keep improving the work.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Link href="/evolution-lab" className={buttonStyles("primary")}>
            Open Evolution Lab
            <Icon name="arrowRight" className="size-4" />
          </Link>
          <Link href="/settings" className={buttonStyles("secondary")}>
            Review your controls
          </Link>
        </div>
      </section>

      <section aria-label="Workspace statistics" className="mb-10 grid grid-cols-1 gap-5 sm:grid-cols-3">
        {stats.map((stat) => (
          <Card key={stat.label} as="article" className="md:p-6">
            <h2 className="text-sm text-ink-subtle">{stat.label}</h2>
            <p className="mt-4 text-3xl font-semibold tabular-nums">{stat.value}</p>
            <p className="mt-2 text-xs text-ink-subtle">{stat.note}</p>
          </Card>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="get-started-title">
          <CardHeader
            id="get-started-title"
            title="Your workspace"
            description="Three places to start exploring."
            action={
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">
                Get started
              </span>
            }
          />
          <ol className="space-y-3">
            {steps.map((step) => (
              <li key={step.number}>
                <Link
                  href={step.href}
                  className="group flex items-start gap-4 rounded-xl bg-surface-tint p-4 ring-1 ring-inset ring-transparent transition-colors duration-150 hover:bg-accent-soft hover:ring-accent/15"
                >
                  <span className="pt-0.5 text-sm font-semibold text-accent tabular-nums">
                    {step.number}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink">{step.title}</span>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-muted">
                      {step.description}
                    </span>
                  </span>
                  <Icon
                    name="arrowRight"
                    className="mt-0.5 size-4 shrink-0 text-ink-subtle transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-accent"
                  />
                </Link>
              </li>
            ))}
          </ol>
        </Card>

        <Card tone="night" aria-labelledby="ai-card-title" className="relative overflow-hidden">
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
            <p className="text-sm text-white/80">
              The assistant is not connected yet. Nothing here calls an AI model.
            </p>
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
      </div>

      <Card className="mt-6" aria-labelledby="roadmap-title">
        <CardHeader
          id="roadmap-title"
          title="Roadmap"
          description="Each capability is delivered behind security, permission and budget controls."
        />
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                    Phase {item.id}
                  </span>
                  {current ? (
                    <StatusBadge status="available" label="In progress" />
                  ) : done ? (
                    <StatusBadge status="available" label="Done" />
                  ) : null}
                </div>
                <p className="mt-2 text-sm font-semibold">{item.name}</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-muted">{item.summary}</p>
              </li>
            );
          })}
        </ol>
      </Card>
    </>
  );
}
