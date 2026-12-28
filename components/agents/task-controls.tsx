import {
  cancelTaskAction,
  markTaskDoneAction,
  queueTaskAction,
  reopenTaskAction,
  retryTaskAction,
  runTaskAction,
} from "@/app/(workspace)/agents/actions";
import { Icon } from "@/components/ui/icon";
import { canCancel, canMarkDone, canRetry, TASK_LIMITS, wasMarkedDone, type AgentTask } from "@/lib/domain/agent-tasks";
import { ActionButton } from "./action-button";

/**
 * Lifecycle controls for one task. Buttons appear only when the action is
 * valid for the task's status; the server re-checks every one.
 */
export function TaskControls({
  task,
  ready,
  readyReason,
  retryBlock,
}: {
  task: AgentTask;
  ready: boolean;
  readyReason?: string;
  /** Set when the task's coordination no longer lets it run: Retry is not offered (the server refuses it too). */
  retryBlock?: string | null;
}) {
  const startable = task.status === "pending" || task.status === "queued";
  return (
    <div className="flex flex-wrap gap-2">
      {startable ? (
        <ActionButton
          action={runTaskAction.bind(null, task.id)}
          variant="primary"
          pendingLabel="Agent working…"
          disabled={!ready}
          title={ready ? "Runs this task now with its assigned agent" : readyReason}
        >
          <Icon name="play" className="size-4" />
          Run now
        </ActionButton>
      ) : null}
      {task.status === "pending" && task.agentId ? (
        <ActionButton action={queueTaskAction.bind(null, task.id)} pendingLabel="Queueing…">
          <Icon name="queue" className="size-4" />
          Add to queue
        </ActionButton>
      ) : null}
      {canRetry(task) && !retryBlock ? (
        <ActionButton
          action={retryTaskAction.bind(null, task.id)}
          pendingLabel="Re-queueing…"
          title={`Attempt ${task.attempts + 1} of ${TASK_LIMITS.maxAttempts}`}
        >
          <Icon name="refresh" className="size-4" />
          Retry ({task.attempts}/{TASK_LIMITS.maxAttempts})
        </ActionButton>
      ) : null}
      {canMarkDone(task) ? (
        <ActionButton action={markTaskDoneAction.bind(null, task.id)} pendingLabel="Saving…" title="You did this yourself">
          <Icon name="check" className="size-4" />
          Mark as done
        </ActionButton>
      ) : null}
      {wasMarkedDone(task) ? (
        <ActionButton action={reopenTaskAction.bind(null, task.id)} variant="ghost" pendingLabel="Reopening…">
          <Icon name="refresh" className="size-4" />
          Reopen
        </ActionButton>
      ) : null}
      {canCancel(task) ? (
        <ActionButton action={cancelTaskAction.bind(null, task.id)} variant="ghost" pendingLabel="Cancelling…">
          <Icon name="ban" className="size-4" />
          Cancel
        </ActionButton>
      ) : null}
    </div>
  );
}
