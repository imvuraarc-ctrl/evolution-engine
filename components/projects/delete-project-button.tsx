"use client";

import { deleteProjectAction } from "@/app/(workspace)/projects/actions";
import { ConfirmDialog } from "@/components/feedback/confirm-dialog";
import { Icon } from "@/components/ui/icon";
import { pluralize } from "@/lib/format";

export function DeleteProjectButton({
  id,
  name,
  objectiveCount,
}: {
  id: string;
  name: string;
  objectiveCount: number;
}) {
  return (
    <ConfirmDialog
      triggerSize="md"
      trigger={
        <>
          <Icon name="trash" className="size-4" />
          Delete
        </>
      }
      title="Delete this project?"
      description={
        <p>
          “{name}”
          {objectiveCount > 0 ? (
            <>
              {" "}
              and its <strong className="font-semibold text-ink">{pluralize(objectiveCount, "objective")}</strong>
            </>
          ) : null}{" "}
          will be permanently deleted. This can’t be undone.
        </p>
      }
      confirmLabel="Delete project"
      pendingLabel="Deleting…"
      onConfirm={() => deleteProjectAction(id)}
    />
  );
}
