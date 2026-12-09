import { Suspense } from "react";
import { Brand } from "./brand";
import { NavLinks, NavLinksFallback } from "./nav-links";
import { PhaseCard } from "./phase-card";

/** Desktop sidebar (md and up). Mobile uses <MobileNav />. */
export function Sidebar() {
  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface p-6 md:flex">
      <div className="mb-10">
        <Brand />
      </div>

      <nav aria-labelledby="sidebar-nav-label" className="flex-1">
        <p
          id="sidebar-nav-label"
          className="mb-3 px-3.5 text-xs font-semibold uppercase tracking-[0.18em] text-ink-subtle"
        >
          Workspace
        </p>
        <Suspense fallback={<NavLinksFallback />}>
          <NavLinks />
        </Suspense>
      </nav>

      <PhaseCard />
    </aside>
  );
}
