import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ProjectForm } from "@/components/projects/project-form";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { getProject } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";
import { updateProjectAction } from "../../actions";

export const metadata: Metadata = {
  title: "Edit project",
};

export default function EditProjectPage({ params }: PageProps<"/projects/[projectId]/edit">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<FormSkeleton label="Loading project…" />}>
        <EditProject params={params} />
      </Suspense>
    </div>
  );
}

async function EditProject({ params }: { params: Promise<{ projectId: string }> }) {
  const { projectId } = await params;
  const project = await getProject(await getWorkspaceContext(), projectId);
  if (!project) notFound();

  return (
    <>
      <BackLink href={`/projects/${project.id}`}>Back to project</BackLink>
      <PageHeader title="Edit project" description={`Update the details of “${project.name}”.`} />
      <Card>
        <ProjectForm
          action={updateProjectAction.bind(null, project.id)}
          initial={{ name: project.name, description: project.description, status: project.status }}
          submitLabel="Save changes"
          pendingLabel="Saving…"
          cancelHref={`/projects/${project.id}`}
        />
      </Card>
    </>
  );
}
