/**
 * Permission model. Every capability belongs to one tier:
 *
 * - autonomous — routine, pre-authorized, no side effects outside the app
 * - policy     — allowed automatically, but only within enforced limits
 * - protected  — sensitive; requires an explicit confirmation from a human
 *
 * Enforcement happens on the server (server/security/permissions.ts). This
 * shared file only describes the rules so the UI can display them.
 */

export const PERMISSION_TIERS = ["autonomous", "policy", "protected"] as const;
export type PermissionTier = (typeof PERMISSION_TIERS)[number];

export const tierInfo: Record<PermissionTier, { label: string; description: string }> = {
  autonomous: {
    label: "Autonomous",
    description: "Routine, pre-authorized actions with no external side effects.",
  },
  policy: {
    label: "Policy-governed",
    description: "Allowed automatically, but only within enforced limits.",
  },
  protected: {
    label: "Protected",
    description: "Sensitive actions that always require your explicit confirmation.",
  },
};

export type ActionDefinition = {
  tier: PermissionTier;
  label: string;
  description: string;
  /** May an AI agent (rather than a person) ever perform it? */
  agentAllowed: boolean;
  /** Disabled actions are refused for everyone in this phase. */
  enabled: boolean;
};

export const ACTIONS = {
  "workspace.read": {
    tier: "autonomous",
    label: "Read workspace context",
    description: "Use your projects, objectives and recent activity as context for AI requests.",
    agentAllowed: true,
    enabled: true,
  },
  "ai.reply": {
    tier: "policy",
    label: "Generate an AI reply",
    description: "Send a message to the configured AI provider, within rate and daily token limits.",
    agentAllowed: false,
    enabled: true,
  },
  "ai.plan": {
    tier: "policy",
    label: "Propose a plan",
    description: "Ask the AI provider for a structured plan. Plans are proposals only.",
    agentAllowed: false,
    enabled: true,
  },
  "plan.apply": {
    tier: "protected",
    label: "Add planned objectives to a project",
    description: "Creates objectives from a plan only after you confirm the exact project and items.",
    agentAllowed: false,
    enabled: true,
  },
  "external.execute": {
    tier: "protected",
    label: "Act in external apps",
    description: "Send messages, make changes or spend money outside Evolution Engine. Not available yet.",
    agentAllowed: false,
    enabled: false,
  },
} as const satisfies Record<string, ActionDefinition>;

export type ActionId = keyof typeof ACTIONS;

export type PolicyLimits = {
  maxMessageLength: number;
  requestsPerMinute: number;
  dailyTokenLimit: number;
  maxReplyTokens: number;
  maxPlanTokens: number;
};
