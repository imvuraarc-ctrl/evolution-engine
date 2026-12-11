import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ProjectStatus } from "@/lib/domain/projects";
import { projectStatusLabels } from "@/lib/domain/projects";
import {
  objectivePriorityLabels,
  objectiveStatusLabels,
  type ObjectivePriority,
  type ObjectiveStatus,
} from "@/lib/domain/objectives";

/** `live` = work in progress right now (sapphire on obsidian). */
export type TagTone = "neutral" | "accent" | "live" | "success" | "warning" | "danger";

const tones: Record<TagTone, string> = {
  neutral: "bg-surface-tint text-ink-muted ring-line-strong",
  accent: "bg-accent-soft text-accent-strong ring-accent/20",
  live: "bg-live-soft text-live ring-live/25",
  success: "bg-success-soft text-success ring-success/20",
  warning: "bg-warning-soft text-warning ring-warning/25",
  danger: "bg-danger-soft text-danger ring-danger/20",
};

/** Compact label for record status, priority and deadlines. */
export function Tag({ tone = "neutral", children, className }: { tone?: TagTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-tag px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const projectTones: Record<ProjectStatus, TagTone> = {
  active: "accent",
  on_hold: "warning",
  completed: "success",
  archived: "neutral",
};

export function ProjectStatusTag({ status }: { status: ProjectStatus }) {
  return <Tag tone={projectTones[status]}>{projectStatusLabels[status]}</Tag>;
}

const objectiveTones: Record<ObjectiveStatus, TagTone> = {
  not_started: "neutral",
  in_progress: "accent",
  blocked: "danger",
  completed: "success",
};

export function ObjectiveStatusTag({ status }: { status: ObjectiveStatus }) {
  return <Tag tone={objectiveTones[status]}>{objectiveStatusLabels[status]}</Tag>;
}

const priorityTones: Record<ObjectivePriority, TagTone> = {
  low: "neutral",
  medium: "neutral",
  high: "warning",
  urgent: "danger",
};

export function PriorityTag({ priority }: { priority: ObjectivePriority }) {
  return (
    <Tag tone={priorityTones[priority]}>
      <span className="sr-only">Priority: </span>
      {objectivePriorityLabels[priority]}
    </Tag>
  );
}
