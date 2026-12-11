import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ObjectiveList } from "@/components/objectives/objective-list";
import { DeleteProjectButton } from "@/components/projects/delete-project-button";
import { BackLink } from "@/components/ui/back-link";
import { buttonStyles } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { ListSkeleton, Skeleton } from "@/components/ui/skeleton";
import { ProjectStatusTag } from "@/components/ui/tag";
import { formatDateTime, pluralize } from "@/lib/format";
import { listObjectives } from "@/server/services/objectives";
import { getProject } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Project",
};

export default function ProjectPage({ params }: PageProps<"/projects/[projectId]">) {
  return (
    <>
      <BackLink href="/projects">All projects</BackLink>
      <Suspense fallback={<ProjectSkeleton />}>
        <ProjectDetail params={params} />
      </Suspense>
    </>
  );
}

async function ProjectDetail({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const ctx = await getWorkspaceContext();
  const [project, objectives] = await Promise.all([
    getProject(ctx, projectId),
    listObjectives(ctx, { projectId }),
  ]);
  if (!project) notFound();

  const open = objectives.filter((o) => o.status !== "completed").length;
  const returnTo = `/projects/${project.id}`;

  return (
    <>
      <header className="mb-8 flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <p data-ui="eyebrow" className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Project</p>
            <ProjectStatusTag status={project.status} />
          </div>
          <h1 data-ui="page-title" className="text-3xl font-semibold tracking-tight break-words text-balance md:text-4xl">
            {project.name}
          </h1>
          {project.description ? (
            <p className="mt-4 leading-relaxed whitespace-pre-line text-ink-muted">{project.description}</p>
          ) : (
            <p className="mt-4 text-ink-subtle">No description yet.</p>
          )}
          <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-1 text-xs text-ink-subtle">
            <div className="flex gap-1">
              <dt>Created</dt>
              <dd>{formatDateTime(project.createdAt)}</dd>
            </div>
            <div className="flex gap-1">
              <dt>Last updated</dt>
              <dd>{formatDateTime(project.updatedAt)}</dd>
            </div>
          </dl>
        </div>
        <div className="flex shrink-0 flex-wrap gap-3">
          <Link href={`/projects/${project.id}/edit`} className={buttonStyles("secondary")}>
            <Icon name="edit" className="size-4" />
            Edit
          </Link>
          <DeleteProjectButton
            id={project.id}
            name={project.name}
            objectiveCount={project.objectiveCount}
          />
        </div>
      </header>

      <Card aria-labelledby="project-objectives-title">
        <CardHeader
          id="project-objectives-title"
          title="Objectives"
          description={
            objectives.length
              ? `${pluralize(open, "open objective")} · ${objectives.length - open} completed`
              : "What this project is working towards."
          }
          action={
            <Link
              href={`/objectives/new?projectId=${project.id}`}
              className={buttonStyles("primary", "sm")}
            >
              <Icon name="plus" className="size-4" />
              Add objective
            </Link>
          }
        />
        {objectives.length ? (
          <ObjectiveList objectives={objectives} returnTo={returnTo} />
        ) : (
          <EmptyState
            icon="target"
            title="No objectives yet"
            description="Break this project into clear objectives with priorities and deadlines."
          >
            <Link
              href={`/objectives/new?projectId=${project.id}`}
              className={buttonStyles("secondary", "sm")}
            >
              <Icon name="plus" className="size-4" />
              Add the first objective
            </Link>
          </EmptyState>
        )}
      </Card>
    </>
  );
}

function ProjectSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading project…</span>
      <div className="mb-8 space-y-4">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-9 w-full max-w-md" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>
      <ListSkeleton rows={3} label="Loading objectives…" />
    </div>
  );
}
