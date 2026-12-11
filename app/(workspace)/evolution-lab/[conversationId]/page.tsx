import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ChatPanel } from "@/components/lab/chat-panel";
import { ContextNote } from "@/components/lab/context-note";
import { DeleteConversationButton } from "@/components/lab/delete-conversation-button";
import { ProviderBadge } from "@/components/lab/provider-status";
import { BackLink } from "@/components/ui/back-link";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDateTime } from "@/lib/format";
import { getConversationDetail, getLabOverview } from "@/server/services/intelligence";
import { listProjects } from "@/server/services/projects";
import { getWorkspaceContext } from "@/server/workspace-context";

export const metadata: Metadata = {
  title: "Conversation",
};

export default function ConversationPage({ params }: PageProps<"/evolution-lab/[conversationId]">) {
  return (
    <>
      <div className="lg:hidden">
        <BackLink href="/evolution-lab">All conversations</BackLink>
      </div>
      <Suspense fallback={<ConversationSkeleton />}>
        <ConversationView params={params} />
      </Suspense>
    </>
  );
}

async function ConversationView({ params }: { params: Promise<{ conversationId: string }> }) {
  const { conversationId } = await params;
  const ctx = await getWorkspaceContext();
  const [detail, overview, projects] = await Promise.all([
    getConversationDetail(ctx, conversationId),
    getLabOverview(ctx),
    listProjects(ctx),
  ]);
  if (!detail) notFound();

  const { conversation, messages, proposals, context } = detail;
  const { configuration, limits, usage } = overview;

  return (
    <>
      <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0">
          <p data-ui="eyebrow" className="text-xs font-semibold tracking-[0.18em] text-accent uppercase">Conversation</p>
          <h1 data-ui="page-title" className="mt-2 text-2xl font-semibold tracking-tight break-words text-balance md:text-3xl">
            {conversation.title}
          </h1>
          <p className="mt-2 text-sm text-ink-subtle">
            Started {formatDateTime(conversation.createdAt)}
            {conversation.projectId ? (
              <>
                {" · Focus: "}
                <Link href={`/projects/${conversation.projectId}`} data-ui="text-link" className="font-medium text-accent-strong hover:underline">
                  {conversation.projectName}
                </Link>
              </>
            ) : null}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <DeleteConversationButton conversationId={conversation.id} title={conversation.title} />
        </div>
      </header>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <ProviderBadge active={configuration.active} />
        <ContextNote summary={context} usage={usage} />
      </div>

      {!configuration.active ? (
        <div
          role="status"
          className="mb-5 flex items-start gap-3 rounded-card bg-warning-soft p-4 text-sm text-warning ring-1 ring-inset ring-warning/25"
        >
          <Icon name="plug" className="mt-0.5 size-4 shrink-0" />
          <p>
            No AI provider is configured, so new messages can’t be sent. Your history is still here.{" "}
            <Link href="/evolution-lab" className="font-medium underline">
              See setup steps
            </Link>
          </p>
        </div>
      ) : null}

      <ChatPanel
        key={conversation.id}
        conversationId={conversation.id}
        messages={messages}
        proposals={proposals}
        projects={projects.map((p) => ({ id: p.id, name: p.name }))}
        focusProjectId={conversation.projectId}
        maxLength={limits.maxMessageLength}
        canSend={Boolean(configuration.active)}
      />
    </>
  );
}

function ConversationSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-9 w-3/4" />
      <Skeleton className="h-24 w-full rounded-card" />
      <Skeleton className="h-24 w-2/3 rounded-card" />
    </div>
  );
}
