import "server-only";

export type Actor = {
  type: "user" | "agent" | "system";
  id: string;
};

export type WorkspaceContext = {
  workspaceId: string;
  /** Who is acting. Permission checks treat agents more strictly than people. */
  actor: Actor;
  // Future: role and membership, resolved from the signed-in session.
};

/** The single workspace created by the first database migration. */
export const DEFAULT_WORKSPACE_ID = "personal";

/** Stand-in identity until accounts exist (roadmap Phase 5: accounts & cloud data). */
export const LOCAL_USER_ID = "local-user";

/**
 * Resolves who is acting and in which workspace. Today there are no
 * accounts, so everything belongs to the personal workspace on this
 * machine. When authentication arrives, this is the one place that reads
 * the session and enforces membership — every service already takes it.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  return { workspaceId: DEFAULT_WORKSPACE_ID, actor: { type: "user", id: LOCAL_USER_ID } };
}
