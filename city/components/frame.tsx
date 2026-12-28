import Link from "next/link";
import type { ReactNode } from "react";
import { Meridian } from "@/components/console/meridian";
import type { Viewer } from "@city/server/viewer";
import { NavLinks, type Destination } from "./nav-links";

/** The console around every City screen: ceramic bar, champagne display, and a tab bar on phones. */
export function Frame({ viewer, narrow, children }: { viewer: Viewer | null; narrow?: boolean; children: ReactNode }) {
  const places: Destination[] = viewer?.room
    ? [
        { href: `/rooms/${viewer.room.handle}`, label: "My Room", icon: "user" },
        { href: "/rooms", label: "Rooms", icon: "overview" },
        { href: "/sharing", label: "What you share", short: "Sharing", icon: "shield" },
        ...(viewer.owner ? [{ href: "/moderation", label: "Review", icon: "target" } as const] : []),
      ]
    : [];
  return (
    <div className={`dna-ceramic-body flex min-h-dvh flex-col ${places.length ? "pb-20 md:pb-0" : ""}`}>
      <a href="#main" className="dna-btn dna-btn-ceramic sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50">Skip to main content</a>
      <header className="dna-frame-bar sticky top-0 z-30">
        <div className="mx-auto flex h-16 max-w-[80rem] items-center justify-between gap-3 px-4 md:px-6">
          <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-dna-control px-1 py-1" aria-label="Evo Engine home">
            <Meridian size={28} ringTone="graphite" node="graphite" tickTone="steel" />
            <span aria-hidden="true" className="flex flex-col leading-tight">
              <span className="text-dna-sm font-semibold tracking-tight text-dna-on-ceramic">Evo</span>
              <span className="text-[0.6rem] font-semibold tracking-[0.3em] text-dna-titanium-on-ceramic">ENGINE</span>
            </span>
          </Link>
          {places.length ? <NavLinks places={places} place="bar" /> : viewer ? null : <Link href="/signin" className="dna-btn dna-btn-ceramic">Sign in</Link>}
        </div>
      </header>
      <main id="main" tabIndex={-1} className="dna-display mx-3 my-3 flex-1 outline-none md:mx-4">
        <div className={`mx-auto w-full px-5 py-8 md:px-10 md:py-12 ${narrow ? "max-w-xl" : "max-w-5xl"}`}>{children}</div>
      </main>
      <p className="px-6 pb-5 text-center text-dna-xs text-dna-on-ceramic">Private test, by invitation. Evo Engine is made by Imvura.</p>
      {places.length ? <NavLinks places={places} place="tabs" /> : null}
    </div>
  );
}
