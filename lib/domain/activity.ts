export const ACTIVITY_ENTITY_TYPES = ["project", "objective"] as const;
export type ActivityEntityType = (typeof ACTIVITY_ENTITY_TYPES)[number];

export const ACTIVITY_ACTIONS = ["created", "updated", "completed", "reopened", "deleted"] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

/**
 * One append-only audit record. Events outlive the records they describe,
 * so `entityId` is not a foreign key and `summary` is stored as text.
 */
export type ActivityEvent = {
  id: string;
  workspaceId: string;
  entityType: ActivityEntityType;
  entityId: string;
  action: ActivityAction;
  summary: string;
  createdAt: string;
};
