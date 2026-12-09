import "server-only";
import { io } from "next/cache";
import {
  ROLE_DEFINITIONS,
  type Agent,
  type AgentField,
  type AgentInput,
  type AgentRole,
  type AgentStatus,
} from "@/lib/domain/agents";
import { describeConfiguration } from "../ai";
import { getDb, transaction } from "../db/connection";
import * as agents from "../repositories/agents";
import { countTasksByStatus, listRuns, listTasks } from "../repositories/agent-tasks";
import { listCoordinations } from "../repositories/coordinations";
import { authorize } from "../security/permissions";
import type { WorkspaceContext } from "../workspace-context";
import { nowIso, type ServiceResult } from "./result";
import { recoverInterruptedRuns } from "./agent-tasks";

/** The Agent Registry: persistent, configurable agents owned by a workspace. */

/* ---------------- reads ---------------- */

export async function listAgents(ctx: WorkspaceContext) {
  await io();
  return agents.listAgents(getDb(), ctx.workspaceId);
}

export async function getAgentDetail(ctx: WorkspaceContext, id: string) {
  await io();
  recoverInterruptedRuns(ctx);
  const db = getDb();
  const agent = agents.findAgent(db, ctx.workspaceId, id);
  if (!agent) return null;
  return {
    agent,
    tasks: listTasks(db, ctx.workspaceId, { agentId: id }).reverse(),
    runs: listRuns(db, ctx.workspaceId, { agentId: id, limit: 30 }),
    events: agents.listAgentEvents(db, ctx.workspaceId, { entityId: id, limit: 20 }),
    providerIssue: providerIssue(agent),
  };
}

/** Headquarters overview: everything needed for the directory and dashboard. */
export async function getHeadquarters(ctx: WorkspaceContext) {
  await io();
  recoverInterruptedRuns(ctx);
  const db = getDb();
  const list = agents.listAgents(db, ctx.workspaceId);
  return {
    agents: list.map((agent) => ({ ...agent, providerIssue: providerIssue(agent) })),
    taskCounts: countTasksByStatus(db, ctx.workspaceId),
    recentRuns: listRuns(db, ctx.workspaceId, { limit: 8 }),
    coordinations: listCoordinations(db, ctx.workspaceId, 5),
    events: agents.listAgentEvents(db, ctx.workspaceId, { limit: 10 }),
    aiConfigured: Boolean(describeConfiguration().active),
    missingStarterRoles: missingStarterRoles(list),
  };
}

/** Secret-free provider status for the agent form. */
export async function getProviderChoices() {
  await io();
  const configuration = describeConfiguration();
  return {
    providers: configuration.providers.map((p) => ({ id: p.id, configured: p.configured, model: p.model })),
    defaultProvider: configuration.active ? { label: configuration.active.label, model: configuration.active.model } : null,
  };
}

/** Why an agent's provider choice cannot run right now, if it cannot. Secret-free. */
export function providerIssue(agent: Pick<Agent, "provider">): string | null {
  const configuration = describeConfiguration();
  if (!configuration.selected) return "AI is switched off (EVOLUTION_AI_PROVIDER is not set).";
  if (agent.provider === "default") return configuration.active ? null : configuration.issue;
  const status = configuration.providers.find((p) => p.id === agent.provider);
  return status?.configured ? null : `${status?.label ?? agent.provider} is not configured on the server.`;
}

/* ---------------- writes ---------------- */

type Denied = { ok: false; reason: "denied"; message: string };

function guard(ctx: WorkspaceContext): Denied | null {
  const decision = authorize(ctx, "agents.manage");
  return decision.allowed ? null : { ok: false, reason: "denied", message: decision.reason };
}

export function createAgent(
  ctx: WorkspaceContext,
  input: AgentInput,
): ServiceResult<Agent, AgentField> | Denied {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    if (agents.findAgentByName(db, ctx.workspaceId, input.name)) {
      return { ok: false, reason: "invalid", fieldErrors: { name: "Another agent already has this name." } };
    }
    const now = nowIso();
    const agent = agents.insertAgent(db, ctx.workspaceId, input, now);
    agents.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "agent", entityId: agent.id, action: "created", summary: `Created agent “${agent.name}” (${ROLE_DEFINITIONS[agent.role].label})` },
      now,
    );
    return { ok: true, value: agent };
  });
}

export function updateAgent(
  ctx: WorkspaceContext,
  id: string,
  input: AgentInput,
): ServiceResult<Agent, AgentField> | Denied {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    const existing = agents.findAgent(db, ctx.workspaceId, id);
    if (!existing) return { ok: false, reason: "not_found" };
    const clash = agents.findAgentByName(db, ctx.workspaceId, input.name);
    if (clash && clash.id !== id) {
      return { ok: false, reason: "invalid", fieldErrors: { name: "Another agent already has this name." } };
    }
    const now = nowIso();
    agents.updateAgent(db, ctx.workspaceId, id, input, now);
    agents.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "agent", entityId: id, action: "configured", summary: `Updated configuration of “${input.name}”` },
      now,
    );
    return { ok: true, value: { ...existing, ...input, updatedAt: now } };
  });
}

const STATUS_VERBS: Record<AgentStatus, string> = {
  active: "Activated",
  inactive: "Deactivated",
  archived: "Archived",
};

export function setAgentStatus(
  ctx: WorkspaceContext,
  id: string,
  status: AgentStatus,
): ServiceResult<Agent> | Denied {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    const existing = agents.findAgent(db, ctx.workspaceId, id);
    if (!existing) return { ok: false, reason: "not_found" };
    if (existing.status === status) return { ok: true, value: existing };
    const now = nowIso();
    agents.setAgentStatus(db, ctx.workspaceId, id, status, now);
    agents.recordAgentEvent(
      db,
      ctx.workspaceId,
      ctx.actor,
      { entityType: "agent", entityId: id, action: status, summary: `${STATUS_VERBS[status]} agent “${existing.name}”` },
      now,
    );
    return { ok: true, value: { ...existing, status, updatedAt: now } };
  });
}

/* ---------------- starter team ---------------- */

const STARTER_ORDER: AgentRole[] = ["coordinator", "architect", "researcher", "planner", "developer", "designer", "tester"];

function missingStarterRoles(list: Agent[]): AgentRole[] {
  const present = new Set(list.filter((a) => a.status !== "archived").map((a) => a.role));
  return STARTER_ORDER.filter((role) => !present.has(role));
}

/**
 * Creates one agent per missing specialist role from the role templates.
 * Only on request, and only for roles with no agent yet — never a fixed,
 * built-in roster. Each created agent is fully editable afterwards.
 */
export function installStarterTeam(ctx: WorkspaceContext): { ok: true; created: string[] } | Denied {
  const denied = guard(ctx);
  if (denied) return denied;
  return transaction((db) => {
    const now = nowIso();
    const created: string[] = [];
    for (const role of missingStarterRoles(agents.listAgents(db, ctx.workspaceId))) {
      const definition = ROLE_DEFINITIONS[role];
      let name = definition.label;
      for (let n = 2; agents.findAgentByName(db, ctx.workspaceId, name); n++) name = `${definition.label} ${n}`;
      const agent = agents.insertAgent(
        db,
        ctx.workspaceId,
        { name, description: definition.summary, role, instructions: "", provider: "default", model: null },
        now,
      );
      agents.recordAgentEvent(
        db,
        ctx.workspaceId,
        ctx.actor,
        { entityType: "agent", entityId: agent.id, action: "created", summary: `Created agent “${name}” from the ${definition.label} template` },
        now,
      );
      created.push(name);
    }
    return { ok: true, created };
  });
}

