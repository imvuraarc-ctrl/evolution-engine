import { Suspense } from "react";
import { HqTabs, HqTabsFallback } from "@/components/agents/hq-tabs";

/** Agent Headquarters (Agents, Tasks, Coordination) sits on a champagne white display: Console 2050 rollout Stage 2, group 1. */
export default function AgentsLayout({ children }: LayoutProps<"/agents">) {
  return (
    <div data-display="champagne">
      <Suspense fallback={<HqTabsFallback />}>
        <HqTabs />
      </Suspense>
      {children}
    </div>
  );
}
