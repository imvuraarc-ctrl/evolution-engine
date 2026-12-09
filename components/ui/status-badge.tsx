import { cn } from "@/lib/cn";

export type FeatureStatus = "available" | "preview" | "planned";

const styles: Record<FeatureStatus, string> = {
  available: "bg-success-soft text-success ring-success/20",
  preview: "bg-accent-soft text-accent-strong ring-accent/20",
  planned: "bg-surface-tint text-ink-subtle ring-line-strong",
};

const defaultLabels: Record<FeatureStatus, string> = {
  available: "Available",
  preview: "Preview — not functional yet",
  planned: "Planned",
};

type StatusBadgeProps = {
  status: FeatureStatus;
  /** Overrides the default label, e.g. "Arrives in Phase 1". */
  label?: string;
  className?: string;
};

/**
 * Honest feature labelling. Anything that does not work yet must carry a
 * `preview` or `planned` badge instead of pretending to function.
 */
export function StatusBadge({ status, label, className }: StatusBadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset whitespace-nowrap",
        styles[status],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          status === "available" && "bg-success",
          status === "preview" && "bg-accent",
          status === "planned" && "bg-ink-subtle/60",
        )}
      />
      {label ?? defaultLabels[status]}
    </span>
  );
}
