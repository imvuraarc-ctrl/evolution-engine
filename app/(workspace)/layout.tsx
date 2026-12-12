import { ConsoleEnvironment } from "@/components/console/environment";
import { StartupRitual } from "@/components/console/startup-ritual";
import { WorkGlow } from "@/components/console/work-glow";
import { ToastProvider } from "@/components/feedback/toast";
import { TopBar } from "@/components/shell/top-bar";
import { TabBar } from "@/components/shell/top-nav";

/**
 * The console: a frosted ceramic top bar (with the destinations and the
 * Companion) over a quiet environment, with the page set into it as an
 * obsidian display. On phones the destinations move to a tab bar at the bottom.
 */
export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <div className="dna">
        <ConsoleEnvironment />
        <WorkGlow />
        <div className="dna-ceramic-body flex min-h-dvh flex-col pb-20 min-[900px]:pb-0">
          <a
            href="#main-content"
            className="dna-btn dna-btn-ceramic sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
          >
            Skip to main content
          </a>

          <StartupRitual />
          <TopBar />
          <main id="main-content" tabIndex={-1} className="console-display mx-3 mt-3 flex-1 outline-none md:mx-4">
            <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:px-10 md:py-12">{children}</div>
          </main>
          <footer className="px-6 py-5 text-center text-[0.7rem] tracking-[0.2em] text-dna-on-ceramic">
            EVOLUTION ENGINE · BUILT TO EVOLVE
          </footer>
          <TabBar />
        </div>
      </div>
    </ToastProvider>
  );
}
