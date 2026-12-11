import type { Metadata } from "next";
import { Suspense } from "react";
import { ChatPanel } from "@/components/lab/chat-panel";
import { ContextNote } from "@/components/lab/context-note";
import { ProviderBadge, ProviderSetup } from "@/components/lab/provider-status";
import { Skeleton } from "@/components/ui/skeleton";
import { getContextSummary, getLabOverview } from "@/server/services/intelligence";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Evolution Lab",
  description: "Ask about your workspace and turn requests into plan proposals you approve.",
};

const suggestions = [
  "What should I focus on this week?",
  "Which objectives are overdue or blocked?",
  "Summarize where each active project stands.",
  "What's missing to finish my highest-priority project?",
];

export default function EvolutionLabPage() {
  return (
    <>
      <header className="mb-6">
        <p data-ui="eyebrow" className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Intelligence</p>
        <h1 data-ui="page-title" className="mt-2 text-3xl font-semibold tracking-tight md:text-4xl">Evolution Lab</h1>
        <p className="mt-3 max-w-2xl leading-relaxed text-ink-muted">
          Ask questions about your projects and objectives, or switch to Plan mode to turn a request into proposed
          objectives and tasks. Plans are proposals — nothing is created until you confirm.
        </p>
      </header>
      <Suspense fallback={<LabSkeleton />}>
        <NewConversation />
      </Suspense>
    </>
  );
}

async function NewConversation() {
  const ctx = await getWorkspaceContext();
  const [overview, projects, context] = await Promise.all([
    getLabOverview(ctx),
    listProjects(ctx),
    getContextSummary(ctx, null),
  ]);
  const { configuration, limits, usage } = overview;

  if (!configuration.active) return <ProviderSetup configuration={configuration} />;

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-3">
        <ProviderBadge active={configuration.active} />
        <ContextNote summary={context} usage={usage} />
      </div>
      <ChatPanel
        conversationId={null}
        messages={[]}
        proposals={[]}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        focusProjectId={null}
        maxLength={limits.maxMessageLength}
        canSend
        suggestions={suggestions}
      />
    </>
  );
}

function LabSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-8 w-64 rounded-full" />
      <Skeleton className="h-40 w-full rounded-card" />
    </div>
  );
}
