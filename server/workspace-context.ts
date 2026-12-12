import "server-only";

export type Actor = {
  type: "user" | "agent" | "system" | "engine";
  id: string;
  /** Engine only: the owner's rule this action runs under, if any. */
  policyId?: string;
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
 * How an actor is written to tables made before the engine existed (their
 * CHECK allows user, agent and system): the engine is a system actor with the
 * id "engine", so its rows stay distinct without rebuilding those tables.
 */
export function storedActorType(actor: Actor): "user" | "agent" | "system" {
  return actor.type === "engine" ? "system" : actor.type;
}

/** The engine's own identity: its own actor, with its own share of the limits. */
export const ENGINE_ACTOR_ID = "engine";

export function engineContext(workspaceId: string, policyId?: string): WorkspaceContext {
  return { workspaceId, actor: policyId ? { type: "engine", id: ENGINE_ACTOR_ID, policyId } : { type: "engine", id: ENGINE_ACTOR_ID } };
}

/**
 * Resolves who is acting and in which workspace. Today there are no
 * accounts, so everything belongs to the personal workspace on this
 * machine. When authentication arrives, this is the one place that reads
 * the session and enforces membership — every service already takes it.
 */
export async function getWorkspaceContext(): Promise<WorkspaceContext> {
  return { workspaceId: DEFAULT_WORKSPACE_ID, actor: { type: "user", id: LOCAL_USER_ID } };
}
