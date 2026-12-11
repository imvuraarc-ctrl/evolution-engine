import type { TaskStatus } from "@/lib/domain/agent-tasks";
import { taskStatusLabels } from "@/lib/domain/agent-tasks";
import type { AgentRole, AgentStatus } from "@/lib/domain/agents";
import { agentStatusLabels, ROLE_DEFINITIONS } from "@/lib/domain/agents";
import type { CoordinationStatus } from "@/lib/domain/coordination";
import { coordinationStatusLabels } from "@/lib/domain/coordination";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { arcPath, Meridian, polar, ROLE_ANGLE } from "@/components/console/meridian";

/**
 * Status marks: every state has a shape, a colour and a word. Marks are
 * 12px SVGs with 1.5px strokes; the word is always shown next to them.
 */

const COLOR = {
  ivory: "text-dna-ivory",
  titanium: "text-dna-titanium",
  dim: "text-dna-titanium-dim",
  sapphire: "text-dna-sapphire",
  amber: "text-dna-amber",
  oxide: "text-dna-oxide",
} as const;
type Tone = keyof typeof COLOR;

function Mark12({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <svg width={12} height={12} viewBox="0 0 12 12" fill="none" aria-hidden className={cn("shrink-0", className)}>
      {children}
    </svg>
  );
}

/* ---------------- tasks ---------------- */

const TASK_TONE: Record<TaskStatus, Tone> = {
  pending: "titanium",
  queued: "titanium",
  running: "sapphire",
  completed: "ivory",
  failed: "oxide",
  cancelled: "dim",
};

export function TaskMark({ status }: { status: TaskStatus }) {
  const ring = <circle cx={6} cy={6.5} r={4} stroke="currentColor" strokeWidth={1.5} />;
  return (
    <Mark12 className={COLOR[TASK_TONE[status]]}>
      {status === "pending" ? ring : null}
      {status === "queued" ? (
        <>
          <circle cx={6} cy={7} r={3.5} stroke="currentColor" strokeWidth={1.5} />
          <path d="M6 0.5v2" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </>
      ) : null}
      {status === "running" ? (
        <>
          <circle cx={6} cy={6} r={5.5} fill="currentColor" opacity={0.25} className="dna-live-pulse" />
          <circle cx={6} cy={6} r={3.25} fill="currentColor" />
        </>
      ) : null}
      {status === "completed" ? <circle cx={6} cy={6} r={4.5} fill="currentColor" /> : null}
      {status === "failed" ? (
        <>
          {ring}
          <path d="M3.5 9 8.5 4" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </>
      ) : null}
      {status === "cancelled" ? (
        <>
          {ring}
          <path d="M3.5 6.5h5" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </>
      ) : null}
    </Mark12>
  );
}

export function TaskStatusLabel({ status, className }: { status: TaskStatus; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-dna-xs font-medium", COLOR[TASK_TONE[status]], className)}>
      <TaskMark status={status} />
      {taskStatusLabels[status]}
    </span>
  );
}

/* ---------------- runs ---------------- */

export type RunOutcome = "running" | "succeeded" | "failed" | "interrupted";

const RUN_TONE: Record<RunOutcome, Tone> = { running: "sapphire", succeeded: "ivory", failed: "oxide", interrupted: "oxide" };
export const RUN_LABEL: Record<RunOutcome, string> = {
  running: "Running",
  succeeded: "Succeeded",
  failed: "Failed",
  interrupted: "Interrupted",
};

export function RunMark({ outcome }: { outcome: RunOutcome }) {
  if (outcome === "running") return <TaskMark status="running" />;
  return (
    <Mark12 className={COLOR[RUN_TONE[outcome]]}>
      {outcome === "succeeded" ? <circle cx={6} cy={6} r={4.5} fill="currentColor" /> : null}
      {outcome === "failed" ? (
        <>
          <circle cx={6} cy={6.5} r={4} stroke="currentColor" strokeWidth={1.5} />
          <path d="M3.5 9 8.5 4" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </>
      ) : null}
      {outcome === "interrupted" ? (
        <path d={arcPath(4.25, -60, 210, 6)} stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
      ) : null}
    </Mark12>
  );
}

export function RunStatusLabel({ outcome }: { outcome: RunOutcome }) {
  return (
    <span className={cn("inline-flex items-center gap-2 text-dna-xs font-medium", COLOR[RUN_TONE[outcome]])}>
      <RunMark outcome={outcome} />
      {RUN_LABEL[outcome]}
    </span>
  );
}

/* ---------------- agents ---------------- */

export function AgentIdentity({
  role,
  status,
  running = false,
  size = 40,
}: {
  role: AgentRole;
  status: AgentStatus;
  running?: boolean;
  size?: number;
}) {
  const label = `${ROLE_DEFINITIONS[role].label} agent, ${running ? "running" : agentStatusLabels[status].toLowerCase()}`;
  if (status === "archived") return <Meridian size={size} ring="solid" ringTone="dim" node="none" ticks={false} label={label} />;
  return (
    <Meridian
      size={size}
      angle={ROLE_ANGLE[role]}
      ring={status === "inactive" ? "dashed" : "solid"}
      ringTone={status === "inactive" ? "titanium" : "ivory"}
      node={status === "inactive" ? "titanium" : "ivory"}
      live={running && status === "active"}
      label={label}
    />
  );
}

const AGENT_TONE: Record<AgentStatus, Tone> = { active: "ivory", inactive: "titanium", archived: "dim" };

export function AgentStatusWord({ status, running = false }: { status: AgentStatus; running?: boolean }) {
  if (running) return <span className="text-dna-xs font-medium text-dna-sapphire">Running</span>;
  return <span className={cn("text-dna-xs font-medium", COLOR[AGENT_TONE[status]])}>{agentStatusLabels[status]}</span>;
}

/* ---------------- coordinations ---------------- */

const COORDINATION_TONE: Record<CoordinationStatus, Tone> = {
  draft: "titanium",
  proposed: "amber",
  active: "ivory",
  completed: "ivory",
  cancelled: "dim",
};

/** The coordinator is the centre; its tasks sit on the ring as status marks. */
export function CoordinationMark({
  status,
  tasks = [],
  size = 56,
}: {
  status: CoordinationStatus;
  tasks?: TaskStatus[];
  size?: number;
}) {
  const label = `Coordination, ${coordinationStatusLabels[status].toLowerCase()}, ${tasks.length} tasks`;
  const ringTone = status === "cancelled" ? "dim" : status === "draft" ? "titanium" : "ivory";
  const fill: Record<TaskStatus, string> = {
    pending: "none",
    queued: "none",
    running: "var(--color-dna-sapphire)",
    completed: "var(--color-dna-ivory)",
    failed: "none",
    cancelled: "none",
  };
  const stroke: Record<TaskStatus, string> = {
    pending: "var(--color-dna-titanium)",
    queued: "var(--color-dna-titanium)",
    running: "var(--color-dna-sapphire)",
    completed: "var(--color-dna-ivory)",
    failed: "var(--color-dna-oxide)",
    cancelled: "var(--color-dna-titanium-dim)",
  };
  return (
    <Meridian
      size={size}
      ring={status === "draft" ? "dashed" : status === "cancelled" ? "gap" : "solid"}
      ringTone={ringTone}
      node={status === "proposed" ? "amber" : "none"}
      ticks={false}
      label={label}
    >
      {status === "draft" || status === "cancelled"
        ? null
        : tasks.map((task, i) => {
            const [x, y] = polar(16, -45 + (i * 360) / Math.max(tasks.length, 1));
            return (
              <circle
                key={i}
                cx={x}
                cy={y}
                r={3.25}
                fill={status === "proposed" ? "var(--color-dna-base)" : fill[task] === "none" ? "var(--color-dna-base)" : fill[task]}
                stroke={status === "proposed" ? "var(--color-dna-titanium)" : stroke[task]}
                strokeWidth={1.25}
                vectorEffect="non-scaling-stroke"
              />
            );
          })}
    </Meridian>
  );
}

export function CoordinationStatusWord({ status }: { status: CoordinationStatus }) {
  return <span className={cn("text-dna-xs font-medium", COLOR[COORDINATION_TONE[status]])}>{coordinationStatusLabels[status]}</span>;
}

/* ---------------- health ---------------- */

export type HealthState = "ready" | "needs_setup" | "issue";

export function HealthMark({ state }: { state: HealthState }) {
  const tone: Tone = state === "ready" ? "ivory" : state === "needs_setup" ? "amber" : "oxide";
  return (
    <Mark12 className={COLOR[tone]}>
      {state === "ready" ? <circle cx={6} cy={6} r={4.5} fill="currentColor" /> : null}
      {state === "needs_setup" ? (
        <>
          <circle cx={6} cy={6} r={4.25} stroke="currentColor" strokeWidth={1.5} />
          <path d="M6 3.75v2.75" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
          <circle cx={6} cy={8.4} r={0.8} fill="currentColor" />
        </>
      ) : null}
      {state === "issue" ? (
        <>
          <circle cx={6} cy={6.5} r={4} stroke="currentColor" strokeWidth={1.5} />
          <path d="M3.5 9 8.5 4" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" />
        </>
      ) : null}
    </Mark12>
  );
}

export const TONE_CLASS = COLOR;
