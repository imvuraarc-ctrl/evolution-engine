import { cn } from "@/lib/cn";
import { describeBudget, type BudgetDisplayInput } from "@/lib/domain/budget-display";
import { Tag } from "./tag";

/**
 * How much of the model's context window an AI call used, collapsed by default.
 * Warnings (shortened, length limit) stay visible as small tags. Renders nothing
 * for rows recorded before these diagnostics existed.
 */
export function BudgetDetails({ className, ...input }: BudgetDisplayInput & { className?: string }) {
  const view = describeBudget(input);
  if (!view) return null;

  return (
    <div className={cn("flex flex-wrap items-start gap-x-2 gap-y-1 text-[0.7rem] text-ink-subtle", className)}>
      {view.markers.map((marker) => (
        <Tag key={marker} tone="warning" className="px-1.5 py-0 text-[0.7rem]">
          {marker}
        </Tag>
      ))}
      <details className="group min-w-0 basis-full">
        <summary className="w-fit cursor-pointer font-medium text-ink-muted hover:text-accent-strong">Context details</summary>
        <dl className="mt-1.5 grid max-w-md grid-cols-[auto_1fr] gap-x-3 gap-y-1 rounded-xl bg-surface-tint p-2.5 ring-1 ring-inset ring-line">
          {view.contextUsed ? (
            <>
              <dt className="font-medium text-ink-muted">{view.refused ? "Needed" : "Context used"}</dt>
              <dd>
                {view.contextUsed}
                {view.modelCounted ? ` (${view.modelCounted})` : null}
              </dd>
            </>
          ) : null}
          {view.replyRoom ? (
            <>
              <dt className="font-medium text-ink-muted">Reply room</dt>
              <dd>{view.replyRoom}</dd>
            </>
          ) : null}
          <dt className="font-medium text-ink-muted">{view.refused ? "Outcome" : "Shortened"}</dt>
          <dd>{view.refused ? "Not sent: too large for the context window" : view.shortened ? "Yes" : "No"}</dd>
          {view.notes.length ? (
            <>
              <dt className="font-medium text-ink-muted">Notes</dt>
              <dd>
                <ul className="space-y-0.5">
                  {view.notes.map((note, index) => (
                    <li key={index}>{note}</li>
                  ))}
                </ul>
              </dd>
            </>
          ) : null}
          {view.hitLengthLimit ? (
            <>
              <dt className="font-medium text-warning">Length limit</dt>
              <dd className="text-warning">The reply was cut off at the reply limit and may be incomplete.</dd>
            </>
          ) : null}
        </dl>
      </details>
    </div>
  );
}
