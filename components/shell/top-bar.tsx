import { ToastOutlet } from "@/components/feedback/toast";
import { Meridian } from "@/components/console/meridian";
import { PHASE } from "@/lib/navigation";
import Link from "next/link";
import { CompanionInstrument, TopNav } from "./top-nav";

/**
 * The frosted ceramic top bar (approved in /design-preview/home): the mark,
 * the seven destinations in a row (from 900px; below that, the tab bar at the
 * bottom), the Companion as a compact instrument and the account placeholder,
 * which does not imply anyone is signed in.
 */
export function TopBar() {
  return (
    <header className="dna-frame-bar sticky top-0 z-30">
      <div className="mx-auto flex h-16 max-w-[90rem] items-center justify-between gap-3 px-4 md:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-dna-control px-1 py-1" aria-label="Evolution Engine — Home">
          <Meridian size={28} ringTone="graphite" node="graphite" tickTone="steel" />
          <span aria-hidden="true" className="hidden flex-col leading-tight min-[1240px]:flex">
            <span className="text-dna-sm font-semibold tracking-tight text-dna-on-ceramic">Evolution</span>
            <span className="text-[0.6rem] font-semibold tracking-[0.3em] text-dna-titanium-on-ceramic">ENGINE</span>
          </span>
        </Link>
        <TopNav />
        <div className="flex shrink-0 items-center gap-2.5">
          <CompanionInstrument />
          <span
            role="img"
            aria-label={`Not signed in. Accounts arrive in Phase ${PHASE.accounts}.`}
            title={`Not signed in. Accounts arrive in Phase ${PHASE.accounts}.`}
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-dna-ceramic-pressed text-dna-sm font-semibold text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18)]"
          >
            <span aria-hidden="true">G</span>
          </span>
        </div>
      </div>
      <ToastOutlet />
    </header>
  );
}
