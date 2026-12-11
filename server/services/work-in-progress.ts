import "server-only";

/**
 * AI replies being generated right now, per workspace. Real, in-memory state
 * for the Companion Module and the work glow: an entry exists only between the
 * moment a request is sent to the model and the moment it returns or fails.
 * Kept on globalThis so every server bundle (pages, actions, route handlers)
 * shares the one record.
 */
type Store = Map<string, Set<string>>;
const KEY = Symbol.for("evolution-engine.replies-in-progress");
const holder = globalThis as unknown as Record<symbol, Store | undefined>;
const store: Store = (holder[KEY] ??= new Map());

let seq = 0;

/** Runs one model request, recording it as in progress until it settles. */
export async function trackReply<T>(workspaceId: string, request: () => Promise<T>): Promise<T> {
  const entry = `${new Date().toISOString()}#${++seq}`;
  const set = store.get(workspaceId) ?? new Set<string>();
  set.add(entry);
  store.set(workspaceId, set);
  try {
    return await request();
  } finally {
    set.delete(entry);
    if (set.size === 0) store.delete(workspaceId);
  }
}

/** When the oldest reply still in progress started, or null when none is. */
export function replyInProgressSince(workspaceId: string): string | null {
  const set = store.get(workspaceId);
  if (!set || set.size === 0) return null;
  return [...set].map((entry) => entry.split("#")[0]).sort()[0];
}
