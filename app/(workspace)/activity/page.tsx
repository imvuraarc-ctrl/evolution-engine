import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon, type IconName } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { ListSkeleton } from "@/components/ui/skeleton";
import { Tag, type TagTone } from "@/components/ui/tag";
import type { ActivityAction, ActivityEvent } from "@/lib/domain/activity";
import { formatDate, formatDateTime } from "@/lib/format";
import { getActivityFeed } from "@/server/services/workspace";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Activity",
  description: "A transparent, reviewable record of every change in your workspace.",
};

const FEED_LIMIT = 100;

const actionStyle: Record<ActivityAction, { label: string; tone: TagTone }> = {
  created: { label: "Created", tone: "accent" },
  updated: { label: "Updated", tone: "neutral" },
  completed: { label: "Completed", tone: "success" },
  reopened: { label: "Reopened", tone: "warning" },
  deleted: { label: "Deleted", tone: "danger" },
};

const entityIcon: Record<ActivityEvent["entityType"], IconName> = {
  project: "projects",
  objective: "target",
};

export default function ActivityPage() {
  return (
    <>
      <PageHeader
        eyebrow="Transparency"
        title="Activity"
        description="Every change in your workspace is recorded here, newest first. Later, actions taken by agents will appear in the same log so they can be reviewed and explained."
      />
      <Suspense fallback={<ListSkeleton rows={6} label="Loading activity…" />}>
        <ActivityFeed />
      </Suspense>
    </>
  );
}

async function ActivityFeed() {
  const events = await getActivityFeed(await getWorkspaceContext(), FEED_LIMIT);

  if (events.length === 0) {
    return (
      <EmptyState
        icon="activity"
        title="No activity yet"
        description="Creating, editing, completing or deleting projects and objectives will be recorded here automatically."
      >
        <Link href="/projects/new" className={buttonStyles("primary")}>
          <Icon name="plus" className="size-4" />
          Create a project
        </Link>
      </EmptyState>
    );
  }

  // Group events by calendar day for easier scanning.
  const groups = new Map<string, ActivityEvent[]>();
  for (const event of events) {
    const day = formatDate(event.createdAt);
    groups.set(day, [...(groups.get(day) ?? []), event]);
  }

  return (
    <div className="space-y-6">
      {[...groups].map(([day, dayEvents]) => (
        <Card key={day} aria-label={`Activity on ${day}`}>
          <h2 className="mb-5 text-sm font-semibold text-ink-subtle">{day}</h2>
          <ol className="relative space-y-5 border-l border-line pl-6">
            {dayEvents.map((event) => {
              const style = actionStyle[event.action];
              return (
                <li key={event.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute top-0.5 -left-[2.3rem] flex size-6 items-center justify-center rounded-full bg-accent-soft text-accent ring-4 ring-surface"
                  >
                    <Icon name={entityIcon[event.entityType]} className="size-3.5" />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <Tag tone={style.tone}>{style.label}</Tag>
                    <p className="text-sm text-ink">{event.summary}</p>
                  </div>
                  <p className="mt-1 text-xs text-ink-subtle">
                    <time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time>
                    {" · "}
                    {event.entityType === "project" ? "Project" : "Objective"}
                  </p>
                </li>
              );
            })}
          </ol>
        </Card>
      ))}
      {events.length === FEED_LIMIT ? (
        <p className="text-center text-xs text-ink-subtle">Showing the latest {FEED_LIMIT} events.</p>
      ) : null}
    </div>
  );
}
