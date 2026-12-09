import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AgentForm } from "@/components/agents/agent-form";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { getAgentDetail, getProviderChoices } from "@/server/services/agents";
import { getWorkspaceContext } from "@/server/workspace-context";
import { updateAgentAction } from "../../actions";

export const metadata: Metadata = { title: "Configure agent" };

export default function EditAgentPage({ params }: PageProps<"/agents/[agentId]/edit">) {
  return (
    <div className="mx-auto max-w-3xl">
      <Suspense fallback={<FormSkeleton label="Loading agent…" />}>
        <EditAgent params={params} />
      </Suspense>
    </div>
  );
}

async function EditAgent({ params }: { params: Promise<{ agentId: string }> }) {
  const { agentId } = await params;
  const [detail, choices] = await Promise.all([
    getAgentDetail(await getWorkspaceContext(), agentId),
    getProviderChoices(),
  ]);
  if (!detail) notFound();
  const { agent } = detail;

  return (
    <>
      <BackLink href={`/agents/${agent.id}`}>Back to {agent.name}</BackLink>
      <PageHeader title={`Configure ${agent.name}`} description="Changes apply to the agent's next run." />
      <Card>
        <AgentForm
          action={updateAgentAction.bind(null, agent.id)}
          providers={choices.providers}
          defaultProvider={choices.defaultProvider}
          initial={agent}
          submitLabel="Save configuration"
          pendingLabel="Saving…"
          cancelHref={`/agents/${agent.id}`}
        />
      </Card>
    </>
  );
}
