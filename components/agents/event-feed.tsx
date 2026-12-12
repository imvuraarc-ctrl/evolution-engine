import { formatDateTime } from "@/lib/format";
import type { AgentEvent } from "@/server/repositories/agents";

const actorLabels: Record<AgentEvent["actorType"], string> = { user: "You", agent: "Agent", system: "System", engine: "Engine" };

/** Audit trail of registry, task and coordination changes, with who made them. */
export function EventFeed({ events }: { events: AgentEvent[] }) {
  if (events.length === 0) return <p className="text-sm text-ink-subtle">No changes recorded yet.</p>;
  return (
    <ol className="space-y-3">
      {events.map((event) => (
        <li key={event.id} className="flex gap-3 text-sm">
          <span
            aria-hidden="true"
            className={
              event.actorType === "agent"
                ? "mt-1.5 size-2 shrink-0 rounded-full bg-accent"
                : event.actorType === "system"
                  ? // The system is not a warning: a small square (a shape, not a colour) tells it apart.
                    "mt-1.5 size-2 shrink-0 rounded-[1px] bg-ink-subtle"
                  : "mt-1.5 size-2 shrink-0 rounded-full ring-1 ring-ink-subtle ring-inset"
            }
          />
          <div className="min-w-0">
            <p className="text-ink">{event.summary}</p>
            <p className="text-xs text-ink-subtle">
              {actorLabels[event.actorType]} · <time dateTime={event.createdAt}>{formatDateTime(event.createdAt)}</time>
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}
