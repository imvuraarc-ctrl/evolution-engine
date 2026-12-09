import { Suspense } from "react";
import { HqTabs, HqTabsFallback } from "@/components/agents/hq-tabs";

export default function AgentsLayout({ children }: LayoutProps<"/agents">) {
  return (
    <>
      <Suspense fallback={<HqTabsFallback />}>
        <HqTabs />
      </Suspense>
      {children}
    </>
  );
}
