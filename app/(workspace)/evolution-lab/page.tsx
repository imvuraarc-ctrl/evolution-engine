import type { Metadata } from "next";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = {
  title: "Evolution Lab",
  description: "Describe objectives in conversation and turn them into plans you approve.",
};

const examples = [
  "Build a booking page for my studio that syncs with my calendar",
  "Every Monday, summarize last week's sales and email the team",
  "Create an internal tool to track equipment loans",
];

const flow: { title: string; description: string; icon: IconName }[] = [
  {
    title: "Describe",
    description: "State an objective in plain language. The Lab asks clarifying questions.",
    icon: "sparkle",
  },
  {
    title: "Plan",
    description: "You receive a structured plan: steps, apps involved, estimated cost and risk.",
    icon: "projects",
  },
  {
    title: "Approve",
    description: "Your policies decide what runs automatically and what waits for you.",
    icon: "shield",
  },
  {
    title: "Execute & evaluate",
    description: "Agents carry out the work, measure the outcome and propose improvements.",
    icon: "activity",
  },
];

export default function EvolutionLabPage() {
  return (
    <>
      <PageHeader
        eyebrow="Conversational creation"
        title="Evolution Lab"
        description="This is where you will describe objectives in conversation and watch them become plans, software and workflows — always within the limits you set."
        actions={<StatusBadge status="preview" label="Preview — AI not connected" />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2" aria-labelledby="composer-title">
          <CardHeader
            id="composer-title"
            title="New objective"
            description="The composer is shown for design review only. It does not send anything."
          />

          <form aria-describedby="composer-status" className="rounded-2xl bg-surface-tint p-3 ring-1 ring-inset ring-line">
            <label htmlFor="objective" className="sr-only">
              Describe your objective
            </label>
            <textarea
              id="objective"
              name="objective"
              rows={5}
              disabled
              placeholder="Describe what you want to achieve…"
              className="w-full resize-none rounded-xl bg-transparent p-3 text-sm leading-relaxed text-ink placeholder:text-ink-subtle focus:outline-none disabled:cursor-not-allowed"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-1 pt-3">
              <p id="composer-status" className="flex items-center gap-2 text-xs text-ink-subtle">
                <Icon name="clock" className="size-4" />
                Conversational creation arrives in Phase 3.
              </p>
              <Button type="submit" size="sm" disabled>
                <Icon name="send" className="size-4" />
                Send
              </Button>
            </div>
          </form>

          <div className="mt-6">
            <h3 className="text-sm font-semibold">Example objectives</h3>
            <p className="mt-1 text-xs text-ink-subtle">
              The kinds of requests the Lab is being designed for.
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {examples.map((example) => (
                <li
                  key={example}
                  className="flex items-start gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-muted ring-1 ring-inset ring-line"
                >
                  <Icon name="sparkle" className="mt-0.5 size-4 shrink-0 text-accent" />
                  {example}
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card tone="night" aria-labelledby="principles-title">
          <p className="text-xs font-semibold tracking-[0.18em] text-accent-glow">PRINCIPLES</p>
          <h2 id="principles-title" className="mt-5 text-xl font-semibold leading-snug">
            Useful autonomy, under your control.
          </h2>
          <ul className="mt-6 space-y-4 text-sm text-white/80">
            {[
              "You decide what agents may do without asking.",
              "Every action is recorded and can be reviewed.",
              "Spending is capped by budgets you set.",
              "Open core, no lock-in to a single AI provider.",
            ].map((principle) => (
              <li key={principle} className="flex gap-3">
                <Icon name="check" className="mt-0.5 size-4 shrink-0 text-accent-glow" />
                {principle}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="mt-6" aria-labelledby="flow-title">
        <CardHeader
          id="flow-title"
          title="How it will work"
          description="From objective to outcome, in four governed steps."
          action={<StatusBadge status="planned" label="Phases 3–5" />}
        />
        <ol className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {flow.map((step, index) => (
            <li key={step.title} className="rounded-xl bg-surface-tint p-4">
              <div className="flex items-center gap-3">
                <span className="flex size-9 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Icon name={step.icon} className="size-[1.15rem]" />
                </span>
                <span className="text-xs font-semibold text-ink-subtle tabular-nums">
                  Step {index + 1}
                </span>
              </div>
              <p className="mt-3 text-sm font-semibold">{step.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-ink-muted">{step.description}</p>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
