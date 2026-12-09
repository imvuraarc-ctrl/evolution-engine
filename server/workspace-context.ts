import "server-only";

export type WorkspaceContext = {
  workspaceId: string;
  // Future: userId, role and permissions, resolved from the signed-in session.
};

/** The single workspace created by the first database migration. */
export const DEFAULT_WORKSPACE_ID = "personal";

/**
 * Resolves who is acting and in which workspace. Today there are no
 * accounts, so everything belongs to the personal workspace on this
 * machine. When authentication arrives, this is the one place that reads
 * the session and enforces membership — every service already takes it.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  return { workspaceId: DEFAULT_WORKSPACE_ID };
}
