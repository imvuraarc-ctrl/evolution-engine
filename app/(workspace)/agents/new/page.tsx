import type { Metadata } from "next";
import { Suspense } from "react";
import { AgentForm } from "@/components/agents/agent-form";
import { BackLink } from "@/components/ui/back-link";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FormSkeleton } from "@/components/ui/skeleton";
import { getProviderChoices } from "@/server/services/agents";
import { createAgentAction } from "../actions";

export const metadata: Metadata = { title: "New agent" };

export default function NewAgentPage() {
  return (
    <div className="mx-auto max-w-3xl">
      <BackLink href="/agents">Agent Headquarters</BackLink>
      <PageHeader
        title="New agent"
        description="Choose a role, refine its instructions and pick the provider and model it should use."
      />
      <Card>
        <Suspense fallback={<FormSkeleton label="Loading form…" />}>
          <NewAgentForm />
        </Suspense>
      </Card>
    </div>
  );
}

async function NewAgentForm() {
  const { providers, defaultProvider } = await getProviderChoices();
  return (
    <AgentForm
      action={createAgentAction}
      providers={providers}
      defaultProvider={defaultProvider}
      initial={{ role: "planner", provider: "default" }}
      submitLabel="Create agent"
      pendingLabel="Creating…"
      cancelHref="/agents"
    />
  );
}
