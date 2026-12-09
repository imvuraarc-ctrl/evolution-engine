import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ObjectiveForm } from "@/components/objectives/objective-form";
import { BackLink } from "@/components/ui/back-link";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Icon } from "@/components/ui/icon";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";
import { createObjectiveAction } from "../actions";

export const metadata: Metadata = {
  title: "New objective",
};

export default function NewObjectivePage({ searchParams }: PageProps<"/objectives/new">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<FormSkeleton label="Loading form…" />}>
        <NewObjective searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function NewObjective({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await searchParams;
  const projects = await listProjects(await getWorkspaceContext());
  const preselected = projects.find((p) => p.id === projectId);
  const back = preselected
    ? { href: `/projects/${preselected.id}`, label: "Back to project" }
    : { href: "/objectives", label: "All objectives" };

  return (
    <>
      <BackLink href={back.href}>{back.label}</BackLink>
      <PageHeader
        title="New objective"
        description={
          preselected
            ? `Add an objective to “${preselected.name}”.`
            : "Describe a clear outcome and the project it belongs to."
        }
      />
      {projects.length === 0 ? (
        <EmptyState
          icon="projects"
          title="Create a project first"
          description="Every objective belongs to a project. Create one, then add objectives to it."
        >
          <Link href="/projects/new" className={buttonStyles("primary")}>
            <Icon name="plus" className="size-4" />
            New project
          </Link>
        </EmptyState>
      ) : (
        <Card>
          <ObjectiveForm
            action={createObjectiveAction}
            projects={projects.map((p) => ({ id: p.id, name: p.name }))}
            initial={{ projectId: preselected?.id ?? (projects.length === 1 ? projects[0].id : "") }}
            submitLabel="Create objective"
            pendingLabel="Creating…"
            cancelHref={back.href}
          />
        </Card>
      )}
    </>
  );
}
