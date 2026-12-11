import { Suspense } from "react";
import { LiveCompanion } from "@/components/console/live-companion";
import { Brand } from "./brand";
import { NavLinks, NavLinksFallback } from "./nav-links";
import { PhaseCard } from "./phase-card";

/** The ceramic navigation rail (md and up), with the Companion Module at its foot. Mobile uses <MobileNav />. */
export function Sidebar() {
  return (
    <aside className="dna-frame-rail sticky top-0 hidden h-dvh w-60 shrink-0 flex-col gap-8 overflow-y-auto px-4 py-6 md:flex">
      <Brand />

      <nav aria-labelledby="sidebar-nav-label" className="flex-1">
        <p id="sidebar-nav-label" className="mb-2 px-2 text-[0.7rem] font-semibold tracking-[0.18em] text-dna-titanium-on-ceramic uppercase">
          Workspace
        </p>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
      </nav>

      <div className="flex flex-col gap-4">
        <PhaseCard />
        <LiveCompanion />
      </div>
    </aside>
  );
}
