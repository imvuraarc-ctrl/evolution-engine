/**
 * Route-level loading skeleton. Today's pages are static and load instantly;
 * this becomes visible once pages fetch workspace data (Phase 1+).
 */
export default function WorkspaceLoading() {
  return (
    <div role="status" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Loading…</span>
      <div className="mb-10 space-y-4">
        <div className="h-3 w-32 rounded-full bg-accent-muted" />
        <div className="h-9 w-full max-w-md rounded-xl bg-line" />
        <div className="h-4 w-full max-w-xl rounded-full bg-line" />
      </div>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {[0, 1, 2].map((key) => (
          <div key={key} className="h-32 rounded-2xl bg-surface ring-1 ring-inset ring-line" />
        ))}
      </div>
      <div className="mt-6 h-64 rounded-2xl bg-surface ring-1 ring-inset ring-line" />
    </div>
  );
}
