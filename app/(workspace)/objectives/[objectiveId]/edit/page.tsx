import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ObjectiveForm } from "@/components/objectives/objective-form";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { getObjective } from "@/server/services/objectives";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";
import { updateObjectiveAction } from "../../actions";

export const metadata: Metadata = {
  title: "Edit objective",
};

export default function EditObjectivePage({
  params,
  searchParams,
}: PageProps<"/objectives/[objectiveId]/edit">) {
  return (
    <div className="mx-auto max-w-2xl">
      <Suspense fallback={<FormSkeleton label="Loading objective…" />}>
        <EditObjective params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function EditObjective({
  params,
  searchParams,
}: {
  params: Promise<{ objectiveId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ objectiveId }, query] = await Promise.all([params, searchParams]);
  const ctx = await getWorkspaceContext();
  const [objective, projects] = await Promise.all([getObjective(ctx, objectiveId), listProjects(ctx)]);
  if (!objective) notFound();

  // Only same-site paths are honoured; the server action re-checks this.
  const requested = typeof query.returnTo === "string" ? query.returnTo : "";
  const returnTo =
    requested.startsWith("/") && !requested.startsWith("//") ? requested : `/projects/${objective.projectId}`;

  return (
    <>
      <BackLink href={returnTo}>Back</BackLink>
      <PageHeader
        title="Edit objective"
        description={
          <>
            In “{objective.projectName}” · created {formatDateTime(objective.createdAt)}
            {objective.completedAt ? ` · completed ${formatDateTime(objective.completedAt)}` : ""}
          </>
        }
      />
      <Card>
        <ObjectiveForm
          action={updateObjectiveAction.bind(null, objective.id, returnTo)}
          projects={projects.map((p) => ({ id: p.id, name: p.name }))}
          initial={{
            projectId: objective.projectId,
            title: objective.title,
            description: objective.description,
            status: objective.status,
            priority: objective.priority,
            deadline: objective.deadline ?? "",
          }}
          submitLabel="Save changes"
          pendingLabel="Saving…"
          cancelHref={returnTo}
        />
      </Card>
    </>
  );
}
