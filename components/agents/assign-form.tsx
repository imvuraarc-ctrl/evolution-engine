"use client";

import { useId, useState, useTransition } from "react";
import { useToast } from "@/components/feedback/toast";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import type { ActionState } from "@/lib/action-state";
import { ROLE_DEFINITIONS } from "@/lib/domain/agents";
import type { AgentOption } from "./task-form";

/** Inline agent (re)assignment for a task. */
export function AssignForm({
  action,
  agents,
  currentAgentId,
  compact = false,
}: {
  action: (formData: FormData) => Promise<ActionState>;
  agents: AgentOption[];
  currentAgentId: string | null;
  compact?: boolean;
}) {
  const id = useId();
  const toast = useToast();
  const [value, setValue] = useState(currentAgentId ?? "");
  const [pending, startTransition] = useTransition();
  const changed = value !== (currentAgentId ?? "");

  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(async () => {
          const result = await action(formData);
          if (result.status === "success") toast.success(result.message);
          else if (result.status === "error") toast.error(result.message);
        });
      }}
    >
      <label htmlFor={id} className={compact ? "sr-only" : "text-sm text-ink-muted"}>
        Agent
      </label>
      <select
        id={id}
        name="agentId"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        className="h-9 max-w-[16rem] min-w-0 rounded-xl bg-surface px-3 text-sm text-ink ring-1 ring-inset ring-line-strong focus:outline-none focus:ring-2 focus:ring-accent"
      >
        <option value="">Unassigned</option>
        {agents.map((agent) => (
          <option key={agent.id} value={agent.id}>
            {agent.name} · {ROLE_DEFINITIONS[agent.role].label}
            {agent.status === "inactive" ? " (inactive)" : ""}
          </option>
        ))}
      </select>
      <Button type="submit" size="sm" variant="secondary" disabled={!changed || pending}>
        {pending ? <Spinner /> : null}
        Save
      </Button>
    </form>
  );
}
