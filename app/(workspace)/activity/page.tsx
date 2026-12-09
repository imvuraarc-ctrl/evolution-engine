import type { Metadata } from "next";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = {
  title: "Activity",
  description: "A transparent, reviewable record of every action in your workspace.",
};

const eventTypes = [
  { label: "Objective created", detail: "When you or a teammate starts something new." },
  { label: "Plan proposed", detail: "When an agent proposes steps, cost and risk." },
  { label: "Approval requested", detail: "When an action needs your decision under your policies." },
  { label: "Action executed", detail: "What ran, which app it touched and what it cost." },
  { label: "Outcome evaluated", detail: "Whether the result met the objective, and what to improve." },
  { label: "Change rolled back", detail: "When a checkpoint was restored, and by whom." },
];

export default function ActivityPage() {
  return (
    <>
      <PageHeader
        eyebrow="Transparency"
        title="Activity"
        description="Every action taken in your workspace — by you or by an agent — will be recorded here so it can be reviewed, explained and, where possible, undone."
      />

      <EmptyState
        icon="activity"
        title="No activity yet"
        description="The activity log starts recording once accounts and projects exist. Nothing has happened in this workspace yet."
      >
        <StatusBadge status="planned" label="Audit log arrives in Phase 1" />
      </EmptyState>

      <Card className="mt-6" aria-labelledby="events-title">
        <CardHeader
          id="events-title"
          title="What will be recorded"
          description="An append-only history you can filter and export."
        />
        <ol className="relative space-y-5 border-l border-line pl-6">
          {eventTypes.map((event) => (
            <li key={event.label} className="relative">
              <span
                aria-hidden="true"
                className="absolute top-1.5 -left-[1.95rem] size-2.5 rounded-full bg-accent-muted ring-4 ring-surface"
              />
              <p className="text-sm font-semibold">{event.label}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-muted">{event.detail}</p>
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}
