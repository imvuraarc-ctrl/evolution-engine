import Link from "next/link";
import { ProjectStatusTag } from "@/components/ui/tag";
import type { ProjectSummary } from "@/lib/domain/projects";
import { formatDate, pluralize } from "@/lib/format";

export function ProjectCard({ project }: { project: ProjectSummary }) {
  const { objectiveCount, completedObjectiveCount } = project;
  const progress = objectiveCount ? Math.round((completedObjectiveCount / objectiveCount) * 100) : 0;

  return (
    <article className="group relative flex h-full flex-col rounded-card bg-surface p-6 shadow-card ring-1 ring-inset ring-line transition-shadow duration-150 hover:shadow-raised hover:ring-accent/25">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold tracking-tight">
          {/* The stretched link makes the whole card clickable. */}
          <Link href={`/projects/${project.id}`} className="after:absolute after:inset-0 after:rounded-card">
            {project.name}
          </Link>
        </h2>
        <ProjectStatusTag status={project.status} />
      </div>
      <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-muted">
        {project.description || <span className="text-ink-subtle">No description yet.</span>}
      </p>
      <div className="mt-5">
        <div className="flex items-center justify-between text-xs text-ink-subtle">
          <span>
            {objectiveCount
              ? `${completedObjectiveCount} of ${pluralize(objectiveCount, "objective")} complete`
              : "No objectives yet"}
          </span>
          <span>Updated {formatDate(project.updatedAt)}</span>
        </div>
        <div
          className="mt-2 h-1.5 overflow-hidden rounded-full bg-accent-muted"
          role="progressbar"
          aria-label={`${project.name} progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={progress}
        >
          <div className="h-full rounded-full bg-accent" style={{ width: `${progress}%` }} />
        </div>
      </div>
    </article>
  );
}
