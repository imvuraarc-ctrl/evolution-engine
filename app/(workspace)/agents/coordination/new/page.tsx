import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CoordinationForm } from "@/components/agents/coordination-form";
import { BackLink } from "@/components/ui/back-link";
import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { listCoordinators } from "@/server/services/coordination";
import { listObjectives } from "@/server/services/objectives";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";
import { createCoordinationAction } from "../../actions";

export const metadata: Metadata = { title: "New coordination" };

export default function NewCoordinationPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/agents/coordination">All coordinations</BackLink>
      <PageHeader
        title="New coordination"
        description="Describe a shared goal. A coordinator agent will propose a task breakdown for your approval."
      />
      <Suspense fallback={<FormSkeleton label="Loading form…" />}>
        <NewCoordination />
      </Suspense>
    </div>
  );
}

async function NewCoordination() {
  const ctx = await getWorkspaceContext();
  const [coordinators, projects, objectives] = await Promise.all([
    listCoordinators(ctx),
    listProjects(ctx),
    listObjectives(ctx),
  ]);
  if (coordinators.length === 0) {
    return (
      <EmptyState
        icon="agents"
        title="You need an active coordinator"
        description="Create an agent with the Coordinator role (or create the starter team), then come back."
      >
        <Link href="/agents/new" className={buttonStyles("primary")}>
          New agent
        </Link>
        <Link href="/agents" className={buttonStyles("secondary")}>
          Agent Headquarters
        </Link>
      </EmptyState>
    );
  }
  return (
    <Card>
      <CoordinationForm
        action={createCoordinationAction}
        coordinators={coordinators}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        objectives={objectives.filter((o) => o.status !== "completed").map((o) => ({ id: o.id, title: o.title, projectId: o.projectId }))}
      />
    </Card>
  );
}
