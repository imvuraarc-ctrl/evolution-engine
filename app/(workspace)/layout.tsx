import { ToastProvider } from "@/components/feedback/toast";
import { Sidebar } from "@/components/shell/sidebar";
import { TopBar } from "@/components/shell/top-bar";

/**
 * Application shell for every workspace route. Future route groups such as
 * (auth) or (marketing) can use their own layouts without this chrome.
 */
export default function WorkspaceLayout({ children }: LayoutProps<"/">) {
  return (
    <ToastProvider>
      <div className="flex min-h-dvh">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-xl focus:bg-surface focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-accent-strong focus:shadow-raised"
        >
          Skip to main content
        </a>

        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <main
            id="main-content"
            tabIndex={-1}
            className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 outline-none sm:px-6 md:px-10 md:py-12"
          >
            {children}
          </main>
          <footer className="px-6 pb-8 text-center text-xs tracking-[0.2em] text-ink-subtle">
            EVOLUTION ENGINE · BUILT TO EVOLVE
          </footer>
        </div>
      </div>
    </ToastProvider>
  );
}
