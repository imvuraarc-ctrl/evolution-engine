import { ToastOutlet } from "@/components/feedback/toast";
import { LiveCompanion } from "@/components/console/live-companion";
import { PHASE } from "@/lib/navigation";
import { Brand } from "./brand";
import { MobileNav } from "./mobile-nav";

/**
 * The top edge of the ceramic body. The account area is a clearly labelled
 * placeholder until authentication arrives; it does not imply anyone is
 * signed in. On narrow screens the Companion folds into one line here.
 */
export function TopBar() {
  return (
    <header className="dna-frame-bar sticky top-0 z-20">
      <div className="flex flex-col gap-3 px-4 pt-4 pb-3 md:py-4 md:pr-10 md:pl-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="md:hidden">
              <Brand />
            </div>
            <p className="hidden text-dna-xs text-dna-titanium-on-ceramic md:block">
              Your workspace · <span className="font-medium text-dna-on-ceramic">Personal workspace</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <p className="hidden text-right text-dna-xs text-dna-titanium-on-ceramic sm:block">
              <span className="font-medium text-dna-on-ceramic">Guest</span> · Sign-in arrives in Phase {PHASE.accounts}
            </p>
            <span
              role="img"
              aria-label={`Not signed in. Accounts arrive in Phase ${PHASE.accounts}.`}
              title={`Not signed in. Accounts arrive in Phase ${PHASE.accounts}.`}
              className="flex size-9 items-center justify-center rounded-full bg-dna-ceramic-pressed text-dna-sm font-semibold text-dna-on-ceramic shadow-[inset_1px_1px_3px_rgb(0_0_0/0.18)]"
            >
              <span aria-hidden="true">G</span>
            </span>
            <MobileNav />
          </div>
        </div>
        <div className="md:hidden">
          <LiveCompanion compact />
        </div>
      </div>
      <ToastOutlet />
    </header>
  );
}
