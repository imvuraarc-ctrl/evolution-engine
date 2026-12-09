import type { Metadata } from "next";
import { Suspense } from "react";
import { TaskForm } from "@/components/agents/task-form";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { listAssignableAgents } from "@/server/services/agent-tasks";
import { listObjectives } from "@/server/services/objectives";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";
import { createTaskAction } from "../../actions";

export const metadata: Metadata = { title: "New task" };

export default function NewTaskPage({ searchParams }: PageProps<"/agents/tasks/new">) {
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/agents/tasks">All tasks</BackLink>
      <PageHeader title="New task" description="Describe one deliverable and choose the agent that should produce it." />
      <Card>
        <Suspense fallback={<FormSkeleton label="Loading form…" />}>
          <NewTaskForm searchParams={searchParams} />
        </Suspense>
      </Card>
    </div>
  );
}

async function NewTaskForm({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { agentId, projectId } = await searchParams;
  const ctx = await getWorkspaceContext();
  const [agents, projects, objectives] = await Promise.all([
    listAssignableAgents(ctx),
    listProjects(ctx),
    listObjectives(ctx),
  ]);
  return (
    <TaskForm
      action={createTaskAction}
      agents={agents}
      projects={projects.map((p) => ({ id: p.id, name: p.name }))}
      objectives={objectives.filter((o) => o.status !== "completed").map((o) => ({ id: o.id, title: o.title, projectId: o.projectId }))}
      initial={{
        agentId: typeof agentId === "string" && agents.some((a) => a.id === agentId) ? agentId : "",
        projectId: typeof projectId === "string" && projects.some((p) => p.id === projectId) ? projectId : "",
      }}
      cancelHref="/agents/tasks"
    />
  );
}
