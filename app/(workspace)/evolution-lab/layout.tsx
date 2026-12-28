import { Suspense } from "react";
import { ConversationNav, ConversationNavFallback } from "@/components/lab/conversation-nav";
import { getLabOverview } from "@/server/services/intelligence";
import { getWorkspaceContext } from "@/server/workspace-context";

/** Evo Lab: conversation history beside the active conversation, on a champagne white display (Stage 2, group 2). */
export default function EvolutionLabLayout({ children }: LayoutProps<"/evolution-lab">) {
  return (
    <div data-display="champagne" className="grid grid-cols-1 gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
      {/* History follows the conversation on small screens, sits beside it on large ones. */}
      <aside className="order-last lg:sticky lg:top-24 lg:order-none lg:self-start">
        <Suspense fallback={<ConversationNavFallback />}>
          <History />
        </Suspense>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

async function History() {
  const { conversations } = await getLabOverview(await getWorkspaceContext());
  return (
    <ConversationNav
      conversations={conversations.map((c) => ({
        id: c.id,
        title: c.title,
        projectName: c.projectName,
        messageCount: c.messageCount,
      }))}
    />
  );
}
