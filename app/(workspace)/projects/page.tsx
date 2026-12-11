import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProjectCard } from "@/components/projects/project-card";
import { buttonStyles } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { CardGridSkeleton } from "@/components/ui/skeleton";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Projects",
  description: "Group objectives and their outcomes into projects.",
};

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Workspace"
        title="Projects"
        description="Projects bring together the objectives you are working towards and, in later phases, the agents and apps that help achieve them."
        actions={
          <Link href="/projects/new" className={buttonStyles("primary")}>
            <Icon name="plus" className="size-4" />
            New project
          </Link>
        }
      />
      <Suspense fallback={<CardGridSkeleton label="Loading projects…" />}>
        <ProjectGrid />
      </Suspense>
    </>
  );
}

async function ProjectGrid() {
  const ctx = await getWorkspaceContext();
  const projects = await listProjects(ctx);

  if (projects.length === 0) {
    return (
      <EmptyState
        icon="projects"
        title="No projects yet"
        description="Create your first project to start organizing objectives. Everything you add is saved on this machine."
      >
        <Link href="/projects/new" className={buttonStyles("secondary")}>
          <Icon name="plus" className="size-4" />
          Create your first project
        </Link>
      </EmptyState>
    );
  }

  return (
    <section aria-label="All projects">
      <p className="mb-4 text-sm text-ink-subtle">
        {projects.length} {projects.length === 1 ? "project" : "projects"} · most recently updated first
      </p>
      <ul className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {projects.map((project) => (
          <li key={project.id}>
            <ProjectCard project={project} />
          </li>
        ))}
      </ul>
    </section>
  );
}
