import { isOneOf, readString, type FieldErrors, type FieldSource, type ValidationResult } from "./validation";

/**
 * Agents are configurable, persistent AI workers. A role supplies default
 * instructions and a description of what the agent is for; every agent can
 * override them. Agents only produce text through the configured provider:
 * they have no tools, no browsing and no external side effects.
 */

export const AGENT_ROLES = [
  "architect",
  "researcher",
  "planner",
  "developer",
  "designer",
  "tester",
  "coordinator",
  "custom",
] as const;
export type AgentRole = (typeof AGENT_ROLES)[number];

export const AGENT_STATUSES = ["active", "inactive", "archived"] as const;
export type AgentStatus = (typeof AGENT_STATUSES)[number];

export const agentStatusLabels: Record<AgentStatus, string> = {
  active: "Active",
  inactive: "Inactive",
  archived: "Archived",
};

/** "default" means: use the workspace provider chosen by EVOLUTION_AI_PROVIDER. */
export const AGENT_PROVIDERS = ["default", "anthropic", "openai", "gemini", "local"] as const;
export type AgentProvider = (typeof AGENT_PROVIDERS)[number];

export const agentProviderLabels: Record<AgentProvider, string> = {
  default: "Workspace default",
  anthropic: "Anthropic",
  openai: "OpenAI",
  gemini: "Google Gemini",
  local: "Local model",
};

export type RoleDefinition = {
  label: string;
  /** What this kind of agent is for, shown in the UI. */
  summary: string;
  /** What it produces today — kept honest: text deliverables only. */
  produces: string;
  defaultInstructions: string;
};

export const ROLE_DEFINITIONS: Record<AgentRole, RoleDefinition> = {
  architect: {
    label: "Architect",
    summary: "Designs system structure, components, data models and technical trade-offs.",
    produces: "Written architecture proposals, component breakdowns and decision records.",
    defaultInstructions:
      "You are a software architect. Propose clear, simple structures. Name components, their responsibilities and the data they own. State trade-offs and the reasons for your choices. Prefer the smallest design that meets the goal.",
  },
  researcher: {
    label: "Researcher",
    summary: "Analyzes a question using what it already knows and the workspace context.",
    produces: "Written findings, comparisons and open questions. It cannot browse the web.",
    defaultInstructions:
      "You are a careful researcher. Separate what you know from what you assume. You have no web access: say when a question needs current or external information that you cannot verify. Summarize findings, options and open questions.",
  },
  planner: {
    label: "Planner",
    summary: "Breaks outcomes into ordered, concrete steps with priorities.",
    produces: "Step-by-step plans, milestones and risk lists.",
    defaultInstructions:
      "You are a pragmatic planner. Turn the task into ordered, concrete steps that a person could follow. Note priorities, dependencies, risks and anything that needs a decision.",
  },
  developer: {
    label: "Developer",
    summary: "Writes and explains code for a described change.",
    produces: "Code and explanations as text. It cannot run, test or deploy code.",
    defaultInstructions:
      "You are a senior software developer. Write clear, correct, minimal code for the task, with brief explanations. You cannot run code: point out anything that must be verified by running it.",
  },
  designer: {
    label: "Designer",
    summary: "Shapes user experience, flows, layout and copy.",
    produces: "Written UX flows, layout descriptions and interface copy.",
    defaultInstructions:
      "You are a product designer. Describe user flows, layout, states (empty, loading, error) and interface copy. Prioritize clarity and accessibility.",
  },
  tester: {
    label: "Tester",
    summary: "Reviews work and designs test cases and acceptance criteria.",
    produces: "Test plans, edge cases and review findings. It cannot execute tests.",
    defaultInstructions:
      "You are a meticulous tester. Derive acceptance criteria, test cases and edge cases. When reviewing other work, list concrete problems by severity. You cannot execute tests; say what must be run to confirm.",
  },
  coordinator: {
    label: "Coordinator",
    summary: "Breaks a shared goal into tasks for specialist agents and consolidates their results.",
    produces: "Task breakdowns for your approval and consolidated reports.",
    defaultInstructions:
      "You are a coordinator of specialist agents. Break goals into a small number of well-scoped tasks, each suited to one specialist role, with explicit dependencies. When consolidating, summarize what was done, what is missing and what should happen next.",
  },
  custom: {
    label: "Custom",
    summary: "A specialist you define entirely through its instructions.",
    produces: "Written output, as described by its instructions.",
    defaultInstructions: "",
  },
};

export const SPECIALIST_ROLES = AGENT_ROLES.filter((role) => role !== "custom" && role !== "coordinator");

export const AGENT_LIMITS = {
  name: 80,
  description: 500,
  instructions: 6000,
  model: 100,
} as const;

export type Agent = {
  id: string;
  workspaceId: string;
  name: string;
  description: string;
  role: AgentRole;
  instructions: string;
  provider: AgentProvider;
  /** Null: use the provider's configured model. */
  model: string | null;
  status: AgentStatus;
  createdAt: string;
  updatedAt: string;
};

export type AgentSummary = Agent & {
  openTaskCount: number;
  completedTaskCount: number;
  lastRunAt: string | null;
};

export type AgentInput = Pick<Agent, "name" | "description" | "role" | "instructions" | "provider" | "model">;

export const AGENT_FIELDS = ["name", "description", "role", "instructions", "provider", "model"] as const;
export type AgentField = (typeof AGENT_FIELDS)[number];

const MODEL_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:/@-]*$/;

export function validateAgentInput(source: FieldSource): ValidationResult<AgentInput, AgentField> {
  const name = readString(source, "name");
  const description = readString(source, "description");
  const role = readString(source, "role");
  const instructions = readString(source, "instructions");
  const provider = readString(source, "provider") || "default";
  const model = readString(source, "model");
  const fieldErrors: FieldErrors<AgentField> = {};

  if (!name) fieldErrors.name = "Give the agent a name.";
  else if (name.length > AGENT_LIMITS.name) fieldErrors.name = `Keep the name under ${AGENT_LIMITS.name} characters.`;
  if (description.length > AGENT_LIMITS.description)
    fieldErrors.description = `Keep the description under ${AGENT_LIMITS.description} characters.`;
  if (!isOneOf(AGENT_ROLES, role)) fieldErrors.role = "Choose a role.";
  if (role === "custom" && !instructions) fieldErrors.instructions = "Custom agents need instructions.";
  if (instructions.length > AGENT_LIMITS.instructions)
    fieldErrors.instructions = `Keep instructions under ${AGENT_LIMITS.instructions.toLocaleString("en")} characters.`;
  if (!isOneOf(AGENT_PROVIDERS, provider)) fieldErrors.provider = "Choose a provider.";
  if (model && (model.length > AGENT_LIMITS.model || !MODEL_PATTERN.test(model)))
    fieldErrors.model = "Use a model ID like the provider lists it (letters, numbers, . - _ : /).";
  if (model && provider === "default")
    fieldErrors.model = "Pick a specific provider to override its model, or leave the model empty.";

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return {
    ok: true,
    data: {
      name,
      description,
      role: role as AgentRole,
      instructions,
      provider: provider as AgentProvider,
      model: model || null,
    },
  };
}

/** Instructions the runtime actually uses: the agent's own, or its role's defaults. */
export function effectiveInstructions(agent: Pick<Agent, "role" | "instructions">): string {
  return agent.instructions || ROLE_DEFINITIONS[agent.role].defaultInstructions;
}
