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
  /** May the engine, acting on its own, perform it? Never true for a protected action. */
  engineAllowed: boolean;
  /** Disabled actions are refused for everyone in this phase. */
  enabled: boolean;
  /** Calls an AI provider, so rate and daily token limits apply. */
  usesAI: boolean;
};

export const ACTIONS = {
  "workspace.read": {
    tier: "autonomous",
    label: "Read workspace context",
    description: "Use your projects, objectives and recent activity as context for AI requests.",
    agentAllowed: true,
    engineAllowed: true,
    enabled: true,
    usesAI: false,
  },
  "ai.reply": {
    tier: "policy",
    label: "Generate an AI reply",
    description: "Send a message to the configured AI provider, within rate and daily token limits.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: true,
  },
  "ai.plan": {
    tier: "policy",
    label: "Propose a plan",
    description: "Ask the AI provider for a structured plan. Plans are proposals only.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: true,
  },
  "plan.apply": {
    tier: "protected",
    label: "Add planned objectives to a project",
    description: "Creates objectives from a plan only after you confirm the exact project and items.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "agents.manage": {
    tier: "autonomous",
    label: "Create and configure agents",
    description: "Create agents, change their instructions and model, activate, deactivate or archive them.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "tasks.manage": {
    tier: "autonomous",
    label: "Manage agent tasks",
    description: "Create tasks, assign agents, queue and cancel tasks.",
    agentAllowed: false,
    engineAllowed: true,
    enabled: true,
    usesAI: false,
  },
  "agent.run": {
    tier: "policy",
    label: "Run an agent",
    description: "Send a task to an agent's AI provider, within rate and daily token limits. You start runs; the engine only by a rule you set.",
    agentAllowed: false,
    engineAllowed: true,
    enabled: true,
    usesAI: true,
  },
  "tasks.record_result": {
    tier: "autonomous",
    label: "Agents record their results",
    description: "An agent may write its output to the task it was assigned — nothing else.",
    agentAllowed: true,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "tasks.propose": {
    tier: "policy",
    label: "Coordinator proposes tasks",
    description: "A coordinator may create proposed tasks for a goal, up to that coordination's task limit (at most 8). They stay inactive until you approve.",
    agentAllowed: true,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "coordination.approve": {
    tier: "protected",
    label: "Approve a coordination plan",
    description: "Makes proposed agent tasks eligible to run, only after you confirm the exact task list.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "engine.analyse": {
    tier: "policy",
    label: "The engine reads and suggests",
    description: "The engine reads the sources you switched on and writes suggestions, within its own share of the limits (2 of the 8 requests a minute, 60,000 tokens a day).",
    agentAllowed: false,
    engineAllowed: true,
    enabled: true,
    usesAI: true,
  },
  "engine.create": {
    tier: "autonomous",
    label: "The engine organises your workspace",
    description: "The engine creates tasks and objectives inside your workspace on its own. Each one is logged with its reason and can be undone for 7 days.",
    agentAllowed: false,
    engineAllowed: true,
    enabled: true,
    usesAI: false,
  },
  "ai.cloud": {
    tier: "protected",
    label: "Send data to a cloud AI provider",
    description: "The engine sends your data off this machine to a cloud AI only after you approve that one request. Thoughts and diary entries are never sent.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "data.delete": {
    tier: "protected",
    label: "Delete your data",
    description: "Deleting your posts or what the engine knows needs your explicit confirmation. The engine never deletes on its own (its Undo only removes what it created).",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "city.link": {
    tier: "protected",
    label: "Link this engine to your City account",
    description: "Sends a one-time code and the name you give this engine to the City, after your yes. Nothing else is sent, and a linked engine still can't publish.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: true,
    usesAI: false,
  },
  "external.execute": {
    tier: "protected",
    label: "Act in external apps or accounts",
    description: "Send messages or change anything in apps and accounts outside Evo Engine. Not available.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: false,
    usesAI: false,
  },
  "external.publish": {
    tier: "protected",
    label: "Publish content",
    description: "Post or publish anything on your behalf. Not available.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: false,
    usesAI: false,
  },
  "external.spend": {
    tier: "protected",
    label: "Spend or transfer money",
    description: "Make purchases, payments or transfers. Not available.",
    agentAllowed: false,
    engineAllowed: false,
    enabled: false,
    usesAI: false,
  },
} as const satisfies Record<string, ActionDefinition>;

export type ActionId = keyof typeof ACTIONS;

export type PolicyLimits = {
  maxMessageLength: number;
  requestsPerMinute: number;
  dailyTokenLimit: number;
  maxReplyTokens: number;
  maxPlanTokens: number;
  maxAgentTokens: number;
};
