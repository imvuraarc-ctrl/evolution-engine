import { Icon } from "@/components/ui/icon";

type ContextNoteProps = {
  summary: { projects: number; objectives: number; activity: number; focusProjectName: string | null };
  usage?: { tokens: number; limit: number };
};

/** Says exactly what workspace data accompanies each request. */
export function ContextNote({ summary, usage }: ContextNoteProps) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-ink-subtle">
      <Icon name="shield" className="size-3.5" />
      <span>
        Context sent with each request: {summary.projects} project{summary.projects === 1 ? "" : "s"},{" "}
        {summary.objectives} objective{summary.objectives === 1 ? "" : "s"}, recent activity
        {summary.focusProjectName ? ` · focused on “${summary.focusProjectName}”` : ""}
      </span>
      {usage ? (
        <span className="tabular-nums">
          · {usage.tokens.toLocaleString("en")} / {usage.limit.toLocaleString("en")} tokens today
        </span>
      ) : null}
    </p>
  );
}
