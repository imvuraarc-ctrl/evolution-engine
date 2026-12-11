import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { agentProviderLabels, ROLE_DEFINITIONS, type AgentSummary } from "@/lib/domain/agents";
import { formatDateTime } from "@/lib/format";
import { AgentStatusTag, RoleTag } from "./tags";

export function AgentCard({ agent, providerIssue }: { agent: AgentSummary; providerIssue: string | null }) {
  return (
    <Link
      href={`/agents/${agent.id}`}
      className="group flex h-full flex-col rounded-card bg-surface p-5 shadow-card ring-1 ring-inset ring-line transition-shadow hover:shadow-raised hover:ring-accent/30"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent-soft font-semibold text-accent-strong">
          {agent.name.slice(0, 1).toUpperCase()}
        </span>
        <div className="flex flex-wrap justify-end gap-1.5">
          <RoleTag role={agent.role} />
          <AgentStatusTag status={agent.status} />
        </div>
      </div>
      <h3 className="mt-4 text-base font-semibold tracking-tight break-words group-hover:text-accent-strong">{agent.name}</h3>
      <p className="mt-1 line-clamp-2 text-sm text-ink-muted">
        {agent.description || ROLE_DEFINITIONS[agent.role].summary}
      </p>
      <dl className="mt-auto grid grid-cols-2 gap-2 pt-4 text-xs">
        <div>
          <dt className="text-ink-subtle">Open tasks</dt>
          <dd className="font-semibold tabular-nums">{agent.openTaskCount}</dd>
        </div>
        <div>
          <dt className="text-ink-subtle">Completed</dt>
          <dd className="font-semibold tabular-nums">{agent.completedTaskCount}</dd>
        </div>
        <div className="col-span-2">
          <dt className="sr-only">Model</dt>
          <dd className="truncate font-mono text-ink-muted">
            {agentProviderLabels[agent.provider]}
            {agent.model ? ` · ${agent.model}` : ""}
          </dd>
        </div>
        <div className="col-span-2 text-ink-subtle">
          {agent.lastRunAt ? `Last run ${formatDateTime(agent.lastRunAt)}` : "Never run"}
        </div>
      </dl>
      {providerIssue && agent.status === "active" ? (
        <p className="mt-3 flex items-start gap-1.5 text-xs text-warning">
          <Icon name="alert" className="mt-px size-3.5 shrink-0" />
          {providerIssue}
        </p>
      ) : null}
    </Link>
  );
}
