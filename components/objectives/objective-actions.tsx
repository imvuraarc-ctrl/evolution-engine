"use client";

import Link from "next/link";
import { useTransition } from "react";
import {
  deleteObjectiveAction,
  setObjectiveCompletionAction,
} from "@/app/(workspace)/objectives/actions";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { useToast } from "@/components/feedback/toast";
import { Button, buttonStyles } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Spinner } from "@/components/ui/spinner";

type ObjectiveActionsProps = {
  id: string;
  title: string;
  completed: boolean;
  /** Where the edit form returns to after saving. */
  returnTo: string;
};

export function ObjectiveActions({ id, title, completed, returnTo }: ObjectiveActionsProps) {
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const toggle = () => {
    startTransition(async () => {
      const result = await setObjectiveCompletionAction(id, !completed);
      if (result.status === "success") toast.success(result.message);
      else if (result.status === "error") toast.error(result.message);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant={completed ? "secondary" : "primary"}
        size="sm"
        onClick={toggle}
        disabled={pending}
        aria-label={completed ? `Reopen “${title}”` : `Mark “${title}” complete`}
      >
        {pending ? <Spinner /> : <Icon name={completed ? "clock" : "check"} className="size-4" />}
        {completed ? "Reopen" : "Complete"}
      </Button>
      <Link
        href={`/objectives/${id}/edit?returnTo=${encodeURIComponent(returnTo)}`}
        className={buttonStyles("ghost", "sm")}
        aria-label={`Edit “${title}”`}
      >
        <Icon name="edit" className="size-4" />
        Edit
      </Link>
      <ConfirmDialog
        triggerVariant="ghost"
        triggerLabel={`Delete “${title}”`}
        trigger={
          <>
            <Icon name="trash" className="size-4" />
            Delete
          </>
        }
        title="Delete this objective?"
        description={
          <p>
            “{title}” will be permanently deleted. This can’t be undone, but the deletion is recorded
            in Activity.
          </p>
        }
        confirmLabel="Delete objective"
        pendingLabel="Deleting…"
        onConfirm={() => deleteObjectiveAction(id)}
      />
    </div>
  );
}
