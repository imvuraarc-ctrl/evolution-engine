"use client";

import Link from "next/link";
import { useId, useState, useTransition } from "react";
import { applyPlanAction, dismissPlanAction } from "@/app/(workspace)/evolution-lab/actions";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast";
import { BudgetDetails } from "@/components/ui/budget-details";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";
import { PriorityTag, Tag } from "@/components/ui/tag";
import type { Message } from "@/lib/domain/conversations";
import type { PlanProposal } from "@/lib/domain/plans";
import { formatCalendarDate, formatDateTime } from "@/lib/format";

export type ProjectOption = { id: string; name: string };

/**
 * A plan proposal from the model. Nothing happens until the person picks
 * the objectives and project and confirms — that confirmation is the only
 * path to the protected "apply plan" action.
 */
export function PlanProposalCard({
  proposal,
  message,
  projects,
}: {
  proposal: PlanProposal;
  message: Message;
  projects: ProjectOption[];
}) {
  const { plan } = proposal;
  const ids = useId();
  const toast = useToast();
  const [selected, setSelected] = useState<number[]>(() => plan.objectives.map((_, i) => i));
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const [dismissing, startDismiss] = useTransition();
  const open = proposal.status === "proposed";
  const projectName = projects.find((p) => p.id === projectId)?.name ?? "";

  const toggle = (index: number) =>
    setSelected((current) =>
      current.includes(index) ? current.filter((i) => i !== index) : [...current, index].sort((a, b) => a - b),
    );

  const dismiss = () =>
    startDismiss(async () => {
      const result = await dismissPlanAction(proposal.id);
      if (result.status === "success") toast.success(result.message);
      else if (result.status === "error") toast.error(result.message);
    });

  return (
    <article
      aria-labelledby={`${ids}-title`}
      className="rounded-card bg-surface p-5 shadow-card ring-1 ring-inset ring-accent/25"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            <Icon name="target" className="size-[1.15rem]" />
          </span>
          <div className="min-w-0">
            <h3 id={`${ids}-title`} className="text-sm font-semibold">
              Plan proposal
            </h3>
            <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{plan.summary}</p>
          </div>
        </div>
        {proposal.status === "accepted" ? (
          <Tag tone="success">
            <Icon name="check" className="size-3.5" />
            Added
          </Tag>
        ) : proposal.status === "dismissed" ? (
          <Tag>Dismissed</Tag>
        ) : (
          <Tag tone="accent">Proposal — not applied</Tag>
        )}
      </header>

      <fieldset className="mt-4" disabled={!open}>
        <legend className="sr-only">Objectives in this plan</legend>
        <ul className="flex flex-col gap-2">
          {plan.objectives.map((objective, index) => {
            const checkboxId = `${ids}-objective-${index}`;
            return (
              <li key={index} className="rounded-xl bg-surface-tint p-3 ring-1 ring-inset ring-line">
                <div className="flex items-start gap-3">
                  {open ? (
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={selected.includes(index)}
                      onChange={() => toggle(index)}
                      className="mt-1 size-4 shrink-0 accent-accent"
                    />
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={open ? checkboxId : undefined} className="text-sm font-semibold break-words">
                        {objective.title}
                      </label>
                      <PriorityTag priority={objective.priority} />
                      {objective.deadline ? (
                        <Tag>
                          <Icon name="calendar" className="size-3.5" />
                          {formatCalendarDate(objective.deadline)}
                        </Tag>
                      ) : null}
                    </div>
                    {objective.description ? (
                      <p className="mt-1 text-xs leading-relaxed text-ink-muted">{objective.description}</p>
                    ) : null}
                    {objective.tasks.length ? (
                      <ul className="mt-2 space-y-1">
                        {objective.tasks.map((task, taskIndex) => (
                          <li key={taskIndex} className="flex gap-2 text-xs text-ink-muted">
                            <span aria-hidden="true" className="mt-1.5 size-1 shrink-0 rounded-full bg-ink-subtle" />
                            <span>
                              <span className="text-ink">{task.title}</span>
                              {task.description ? ` — ${task.description}` : ""}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {plan.assumptions.length || plan.risks.length ? (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {plan.assumptions.length ? <NoteList title="Assumptions" items={plan.assumptions} /> : null}
          {plan.risks.length ? <NoteList title="Risks & open questions" items={plan.risks} /> : null}
        </div>
      ) : null}

      <footer className="mt-4 border-t border-line pt-4">
        {proposal.status === "accepted" ? (
          <p className="text-sm text-ink-muted">
            Added to{" "}
            {proposal.acceptedProjectId ? (
              <Link href={`/projects/${proposal.acceptedProjectId}`} data-ui="text-link" className="font-medium text-accent-strong hover:underline">
                {proposal.acceptedProjectName ?? "the project"}
              </Link>
            ) : (
              "a project that was since deleted"
            )}
            .
          </p>
        ) : proposal.status === "dismissed" ? (
          <p className="text-sm text-ink-subtle">This plan was dismissed. Nothing was created.</p>
        ) : projects.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted">Create a project first to add these objectives to it.</p>
            <Link href="/projects/new" className={buttonStyles("secondary", "sm")}>
              <Icon name="plus" className="size-4" />
              New project
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <label htmlFor={`${ids}-project`} className="text-sm text-ink-muted">
                Add to
              </label>
              <select
                id={`${ids}-project`}
                value={projectId}
                onChange={(event) => setProjectId(event.target.value)}
                className="h-9 max-w-[16rem] rounded-control bg-surface px-3 text-sm text-ink ring-1 ring-inset ring-line-strong focus:outline-none focus:ring-2 focus:ring-accent"
              >
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={dismiss} disabled={dismissing}>
                {dismissing ? <Spinner /> : null}
                Dismiss
              </Button>
              <ConfirmDialog
                tone="accent"
                triggerVariant="primary"
                triggerDisabled={selected.length === 0 || !projectId}
                trigger={
                  <>
                    <Icon name="check" className="size-4" />
                    Review & add {selected.length}
                  </>
                }
                title={`Add ${selected.length} objective${selected.length === 1 ? "" : "s"} to “${projectName}”?`}
                description={
                  <>
                    <p>These objectives will be created as “Not started”, with their tasks as a checklist:</p>
                    <ul className="mt-2 list-disc space-y-0.5 pl-5">
                      {selected.map((index) => (
                        <li key={index} className="text-ink">
                          {plan.objectives[index]?.title}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2">Nothing else happens: no messages are sent and no external apps are touched.</p>
                  </>
                }
                confirmLabel="Add objectives"
                pendingLabel="Adding…"
                onConfirm={() => applyPlanAction(proposal.id, projectId, selected)}
              />
            </div>
          </div>
        )}
      </footer>

      <p className="mt-3 flex flex-wrap gap-x-2 text-[0.7rem] text-ink-subtle">
        {message.model ? <span className="font-mono">{message.model}</span> : null}
        <time dateTime={message.createdAt}>· {formatDateTime(message.createdAt)}</time>
      </p>
      <BudgetDetails budget={message.budget} inputTokens={message.inputTokens} errorCode={message.errorCode} className="mt-1" />
    </article>
  );
}

function NoteList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="rounded-xl p-3 ring-1 ring-inset ring-line">
      <h4 className="text-xs font-semibold text-ink">{title}</h4>
      <ul className="mt-1.5 space-y-1 text-xs leading-relaxed text-ink-muted">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  );
}
