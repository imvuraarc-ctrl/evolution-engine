import { StartupRitual } from "@/components/console/startup-ritual";
import { ToastProvider } from "@/components/feedback/toast";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";

/**
 * The console: a ceramic body (navigation rail and top bar) with the page
 * set into it as a display. Screens that have moved over to Console 2050
 * make the display obsidian; the others keep their old light style until
 * their rollout stage (see `.console-display` in app/globals.css).
 */
export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <div className="dna">
        <div className="dna-ceramic flex min-h-dvh">
          <a
            href="#main-content"
            className="dna-btn dna-btn-ceramic sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50"
          >
            Skip to main content
          </a>

          <StartupRitual />
          <Sidebar />

          <div className="flex min-w-0 flex-1 flex-col">
            <TopBar />
            <main id="main-content" tabIndex={-1} className="console-display mx-3 flex-1 outline-none md:mr-4 md:ml-0">
              <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 md:px-10 md:py-12">{children}</div>
            </main>
            <footer className="px-6 py-5 text-center text-[0.7rem] tracking-[0.2em] text-dna-titanium-on-ceramic">
              EVOLUTION ENGINE · BUILT TO EVOLVE
            </footer>
          </div>
        </div>
      </div>
    </ToastProvider>
  );
}
