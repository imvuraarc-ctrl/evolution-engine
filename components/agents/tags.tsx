import { Tag, type TagTone } from "@/components/ui/tag";
import { agentStatusLabels, ROLE_DEFINITIONS, type AgentRole, type AgentStatus } from "@/lib/domain/agents";
import { taskStatusLabels, type RunStatus, type TaskStatus } from "@/lib/domain/agent-tasks";
import { coordinationStatusLabels, type CoordinationStatus } from "@/lib/domain/coordination";

const agentTones: Record<AgentStatus, TagTone> = { active: "success", inactive: "neutral", archived: "neutral" };

export function AgentStatusTag({ status }: { status: AgentStatus }) {
  return (
    <Tag tone={agentTones[status]}>
      {status === "active" ? <span aria-hidden="true" className="size-1.5 rounded-full bg-success" /> : null}
      {agentStatusLabels[status]}
    </Tag>
  );
}

export function RoleTag({ role }: { role: AgentRole }) {
  return <Tag tone="accent">{ROLE_DEFINITIONS[role].label}</Tag>;
}

const taskTones: Record<TaskStatus, TagTone> = {
  pending: "neutral",
  queued: "accent",
  running: "warning",
  completed: "success",
  failed: "danger",
  cancelled: "neutral",
};

export function TaskStatusTag({ status }: { status: TaskStatus }) {
  return <Tag tone={taskTones[status]}>{taskStatusLabels[status]}</Tag>;
}

const runLabels: Record<RunStatus, string> = { running: "Running", succeeded: "Succeeded", failed: "Failed" };
const runTones: Record<RunStatus, TagTone> = { running: "warning", succeeded: "success", failed: "danger" };

export function RunStatusTag({ status }: { status: RunStatus }) {
  return <Tag tone={runTones[status]}>{runLabels[status]}</Tag>;
}

const coordinationTones: Record<CoordinationStatus, TagTone> = {
  draft: "neutral",
  proposed: "warning",
  active: "accent",
  completed: "success",
  cancelled: "neutral",
};

export function CoordinationStatusTag({ status }: { status: CoordinationStatus }) {
  return <Tag tone={coordinationTones[status]}>{coordinationStatusLabels[status]}</Tag>;
}
