import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { ObjectiveStatusTag, PriorityTag, Tag } from "@/components/ui/tag";
import type { ObjectiveWithProject } from "@/lib/domain/objectives";
import { formatCalendarDate, todayCalendarDate } from "@/lib/format";
import { cn } from "@/lib/cn";
import { ObjectiveActions } from "./objective-actions";

type ObjectiveListProps = {
  objectives: ObjectiveWithProject[];
  /** Show which project each objective belongs to (cross-project lists). */
  showProject?: boolean;
  returnTo: string;
};

export function ObjectiveList({ objectives, showProject = false, returnTo }: ObjectiveListProps) {
  const today = todayCalendarDate();
  return (
    <ul className="divide-y divide-line">
      {objectives.map((objective) => {
        const completed = objective.status === "completed";
        const overdue = !completed && objective.deadline !== null && objective.deadline < today;
        return (
          <li key={objective.id} className="py-4 first:pt-0 last:pb-0">
            <article aria-labelledby={`objective-${objective.id}`} className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3
                    id={`objective-${objective.id}`}
                    className={cn(
                      "text-sm font-semibold text-ink",
                      completed && "text-ink-subtle line-through decoration-ink-subtle/50",
                    )}
                  >
                    {objective.title}
                  </h3>
                  <ObjectiveStatusTag status={objective.status} />
                  <PriorityTag priority={objective.priority} />
                  {objective.deadline ? (
                    <Tag tone={overdue ? "danger" : "neutral"}>
                      <Icon name="calendar" className="size-3.5" />
                      <span className="sr-only">Deadline: </span>
                      {formatCalendarDate(objective.deadline)}
                      {overdue ? " · Overdue" : ""}
                    </Tag>
                  ) : null}
                </div>
                {objective.description ? (
                  <p className="mt-1.5 line-clamp-3 text-sm leading-relaxed whitespace-pre-line text-ink-muted">
                    {objective.description}
                  </p>
                ) : null}
                {showProject ? (
                  <p className="mt-1.5 text-xs text-ink-subtle">
                    In{" "}
                    <Link
                      href={`/projects/${objective.projectId}`}
                      data-ui="text-link" className="font-medium text-accent-strong underline-offset-2 hover:underline"
                    >
                      {objective.projectName}
                    </Link>
                  </p>
                ) : null}
              </div>
              <ObjectiveActions
                id={objective.id}
                title={objective.title}
                completed={completed}
                returnTo={returnTo}
              />
            </article>
          </li>
        );
      })}
    </ul>
  );
}
