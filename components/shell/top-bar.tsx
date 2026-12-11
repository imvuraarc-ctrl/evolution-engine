import { ToastOutlet } from "@/components/feedback/toast";
import { PHASE } from "@/lib/navigation";
import { Brand } from "./brand";
import { MobileNav } from "./mobile-nav";

/**
 * Workspace header. The account area is a clearly labelled placeholder until
 * authentication arrives; it does not imply anyone is signed in.
 */
export function TopBar() {
  return (
    <header className="sticky top-0 z-20 border-b border-line bg-canvas/85 backdrop-blur supports-[backdrop-filter]:bg-canvas/70">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 md:h-20 md:px-10">
        <div className="flex items-center gap-3">
          <MobileNav />
          <div className="md:hidden">
            <Brand />
          </div>
          <div className="hidden md:block">
            <p className="text-sm text-ink-subtle">Your workspace</p>
            <p className="text-sm font-semibold text-ink">Personal workspace</p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden text-right sm:block">
            <p className="text-sm font-semibold text-ink">Guest</p>
            <p className="text-xs text-ink-subtle">Sign-in arrives in Phase {PHASE.accounts}</p>
          </div>
          <span
            role="img"
            aria-label={`Not signed in. Accounts arrive in Phase ${PHASE.accounts}.`}
            title={`Not signed in. Accounts arrive in Phase ${PHASE.accounts}.`}
            className="flex size-10 items-center justify-center rounded-full bg-accent-muted font-bold text-accent-strong"
          >
            <span aria-hidden="true">G</span>
          </span>
        </div>
      </div>
      <ToastOutlet />
    </header>
  );
}
