import Link from "next/link";
import { BudgetDetails } from "@/components/ui/budget-details";
import { EmptyState } from "@/components/ui/empty-state";
import type { AgentRun } from "@/lib/domain/agent-tasks";
import { formatDateTime } from "@/lib/format";
import { RunStatusTag } from "./tags";

const purposeLabels: Record<AgentRun["purpose"], string> = {
  task: "Task run",
  coordination_plan: "Coordination proposal",
  coordination_report: "Coordination report",
};

function duration(ms: number | null): string | null {
  if (ms == null) return null;
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

/** Execution history: every AI request an agent made, with outcome and cost. */
export function RunHistory({ runs, showTask = true }: { runs: AgentRun[]; showTask?: boolean }) {
  if (runs.length === 0) {
    return (
      <EmptyState
        icon="clock"
        title="No runs yet"
        description="Each time an agent works, the request, outcome, model and token use are recorded here."
      />
    );
  }
  return (
    <ol className="divide-y divide-line">
      {runs.map((run) => {
        const tokens =
          run.inputTokens != null || run.outputTokens != null ? (run.inputTokens ?? 0) + (run.outputTokens ?? 0) : null;
        return (
          <li key={run.id} className="py-3 first:pt-0 last:pb-0">
            <div className="flex flex-wrap items-center gap-2">
              <RunStatusTag status={run.status} />
              <span className="text-sm font-medium">{purposeLabels[run.purpose]}</span>
              {showTask && run.taskId ? (
                <Link href={`/agents/tasks/${run.taskId}`} data-ui="text-link" className="min-w-0 truncate text-sm text-accent-strong hover:underline">
                  {run.taskTitle}
                </Link>
              ) : null}
              {run.agentId ? (
                <Link href={`/agents/${run.agentId}`} className="text-sm text-ink-muted hover:text-accent-strong">
                  · {run.agentName}
                </Link>
              ) : null}
            </div>
            <p className="mt-1 flex flex-wrap gap-x-2 text-xs text-ink-subtle">
              <time dateTime={run.startedAt}>{formatDateTime(run.startedAt)}</time>
              {run.model ? <span className="font-mono">· {run.provider}/{run.model}</span> : null}
              {duration(run.durationMs) ? <span>· {duration(run.durationMs)}</span> : null}
              {tokens != null ? <span>· {tokens.toLocaleString("en")} tokens</span> : null}
            </p>
            <BudgetDetails budget={run.budget} inputTokens={run.inputTokens} errorCode={run.errorCode} className="mt-1.5" />
            {run.errorMessage ? (
              <p className="mt-1.5 text-xs text-danger">
                <span className="font-mono">{run.errorCode}</span>: {run.errorMessage}
              </p>
            ) : null}
            {run.output ? (
              <details className="mt-2 group">
                <summary className="cursor-pointer text-xs font-medium text-ink-muted hover:text-accent-strong">
                  {run.status === "failed" ? "Show rejected output" : "Show output"}
                </summary>
                <pre className="mt-2 max-h-80 overflow-auto rounded-xl bg-surface-tint p-3 text-xs leading-relaxed whitespace-pre-wrap break-words ring-1 ring-inset ring-line">
                  {run.output}
                </pre>
              </details>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
